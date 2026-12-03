import { NextResponse } from "next/server";
import { z } from "zod";
import { badRequest, fromZod, requireMailAdmin } from "../../../../mail/_guard";
import { sendMessage, smtpConfig, type OutgoingMessageRow } from "@/lib/email";
import { CURRENT_VOLUNTEER_FILTER } from "@/lib/intake";
import type { Json } from "@/lib/supabase/database.types";
import {
  buildAcceptanceEmail,
  decisionError,
  VOLUNTEER_ACCEPTED_TEMPLATE_CODES,
  VOLUNTEER_DECISIONS,
  volunteerAudience,
} from "@/lib/volunteer-decision";

export const dynamic = "force-dynamic";

// sendEmail false accepts without the email, for a camp whose letter is not ready yet.
const DecisionSchema = z.object({ decision: z.enum(VOLUNTEER_DECISIONS), sendEmail: z.boolean().optional() });

type Guard = Extract<Awaited<ReturnType<typeof requireMailAdmin>>, { ok: true }>;

/**
 * Reads the application (current season, active camp only) and builds the
 * acceptance email exactly as it would go out. Shared by the preview and the
 * decision so the director confirms the same words that are sent.
 */
async function load(guard: Guard, id: string) {
  const campId = guard.membership.campId;
  const { data: app, error } = await guard.supabase
    .from("staff_applications")
    .select("id, first_name, last_name, email, role_applied, birth_date, status, decided_by, decided_at")
    .eq("id", id)
    .eq("camp_id", campId)
    .or(CURRENT_VOLUNTEER_FILTER)
    .maybeSingle();
  if (error) return { response: NextResponse.json({ error: error.message }, { status: 400 }) };
  if (!app) {
    return { response: NextResponse.json({ error: "That is not a current volunteer application in this camp." }, { status: 404 }) };
  }

  const audience = volunteerAudience(app);
  const code = VOLUNTEER_ACCEPTED_TEMPLATE_CODES[audience];
  const [{ data: camp }, { data: cc }, { data: template }] = await Promise.all([
    guard.supabase.from("camps").select("name, director_email").eq("id", campId).maybeSingle(),
    // Read on its own so a database without the CC column still works.
    guard.supabase.from("camps").select("director_cc_emails").eq("id", campId).maybeSingle(),
    guard.supabase.from("email_templates").select("id, subject, body").eq("camp_id", campId).eq("code", code).maybeSingle(),
  ]);

  const email = buildAcceptanceEmail({
    audience,
    template: template ?? null,
    campName: camp?.name ?? "camp",
    firstName: app.first_name,
    lastName: app.last_name,
    email: app.email,
    directorEmail: camp?.director_email ?? null,
    directorCcEmails: cc?.director_cc_emails ?? null,
  });
  return { app, audience, email, templateId: template?.id ?? null };
}

/** The acceptance email as it would go out, for the confirm step. */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const guard = await requireMailAdmin();
  if (!guard.ok) return guard.response;
  const { id } = await ctx.params;

  const loaded = await load(guard, id);
  if ("response" in loaded) return loaded.response;
  const { app, audience, email, templateId } = loaded;

  const problems = [...email.problems];
  if (!smtpConfig()) problems.push("Email delivery is not set up for this site yet.");
  return NextResponse.json({
    status: app.status,
    audience,
    usingCampTemplate: Boolean(templateId),
    subject: email.subject,
    body: email.body,
    recipients: email.recipients,
    problems,
  });
}

/**
 * Records the decision. Accepting sends the acceptance email straight away:
 * the row is written already approved by the person who clicked, then handed
 * to sendMessage, the one path to SMTP. Not accepted sends nothing.
 */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const guard = await requireMailAdmin();
  if (!guard.ok) return guard.response;
  const { id } = await ctx.params;

  const parsed = DecisionSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fromZod(parsed.error);
  const { decision } = parsed.data;
  const sendEmail = decision === "accepted" && parsed.data.sendEmail !== false;

  const loaded = await load(guard, id);
  if ("response" in loaded) return loaded.response;
  const { app, email, templateId } = loaded;

  const refusal = decisionError(app.status, decision);
  if (refusal) return badRequest(refusal);

  if (sendEmail) {
    if (email.problems.length > 0) return badRequest(`Nothing was changed. ${email.problems.join(" ")}`);
    if (!smtpConfig()) {
      return NextResponse.json({ error: "Email delivery is not set up for this site yet. Nothing was changed." }, { status: 503 });
    }
  }

  const campId = guard.membership.campId;
  const now = new Date().toISOString();

  // Only if the status is still what we read, so two clicks cannot both send.
  let update = guard.supabase
    .from("staff_applications")
    .update({ status: decision, decided_by: guard.userId, decided_at: now, updated_at: now })
    .eq("id", id)
    .eq("camp_id", campId);
  update = app.status === null ? update.is("status", null) : update.eq("status", app.status);
  const { data: updated, error: updateError } = await update.select("id");
  if (updateError) return NextResponse.json({ error: updateError.message }, { status: 400 });
  if (!updated || updated.length === 0) {
    return NextResponse.json({ error: "Someone else just changed this application. Reload and try again." }, { status: 409 });
  }

  if (!sendEmail) {
    return NextResponse.json({ status: decision, emailSent: false });
  }

  const { data: message, error: insertError } = await guard.supabase
    .from("outgoing_messages")
    .insert({
      camp_id: campId,
      template_id: templateId,
      subject: email.subject,
      body: email.body,
      audience_label: "Volunteer accepted",
      recipients: email.recipients as unknown as Json,
      source_view: "volunteer_accepted",
      scheduled_for: now,
      status: "approved",
      approved_by: guard.userId,
      approved_at: now,
    })
    .select("id, camp_id, subject, body, audience_label, recipients, source_view, scheduled_for, status")
    .single();

  if (insertError || !message) {
    // Put the application back so the director can try again.
    await guard.supabase
      .from("staff_applications")
      .update({ status: app.status, decided_by: app.decided_by, decided_at: app.decided_at })
      .eq("id", id)
      .eq("camp_id", campId)
      .eq("status", decision);
    return NextResponse.json(
      { error: `The email could not be saved, so nothing was changed. ${insertError?.message ?? ""}`.trim() },
      { status: 500 },
    );
  }

  await guard.supabase
    .from("staff_applications")
    .update({ decision_message_id: message.id })
    .eq("id", id)
    .eq("camp_id", campId);

  const outcome = await sendMessage(guard.supabase, message as unknown as OutgoingMessageRow);
  if (!outcome.ok) {
    return NextResponse.json({
      status: decision,
      emailSent: false,
      messageId: message.id,
      reason: `Accepted, but the email did not go out: ${outcome.reason}. You can send it again from Mail.`,
    });
  }
  return NextResponse.json({ status: decision, emailSent: true, messageId: message.id });
}
