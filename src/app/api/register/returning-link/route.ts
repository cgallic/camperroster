import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { lookupCampBySlug } from "@/lib/campLookup";
import { normalizeSlug } from "@/lib/formContracts";
import { sendMessage, type OutgoingMessageRow } from "@/lib/email";
import { siteOrigin } from "@/lib/staff-invitations";
import { campSlugForHost } from "@/lib/custom-domains";
import { findReturningGuardian } from "@/lib/returning-prefill-server";
import {
  RETURNING_SESSION_COOKIE,
  issueReturningLinkToken,
  looksLikeEmail,
  normalizeEmail,
} from "@/lib/returning-prefill";
import {
  RETURNING_LINK_SOURCE,
  returningLinkEmail,
  returningLinkOpenPath,
} from "@/lib/returning-link-email";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** At most this many links to one address in RATE_WINDOW_MINUTES, and this many per camp per hour. */
const PER_ADDRESS = 3;
const PER_CAMP_HOURLY = 200;
const RATE_WINDOW_MINUTES = 15;

/**
 * A returning parent asks for their sign-in link. The answer is the same
 * whether or not the email is on file, so the form cannot be used to learn
 * who registered at a camp. The link goes only to the address on file.
 */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { camp?: unknown; email?: unknown; invite?: unknown };
  const email = normalizeEmail(body.email);
  const campSlug = normalizeSlug(typeof body.camp === "string" ? body.camp : "");
  if (!looksLikeEmail(email)) return NextResponse.json({ error: "Enter the email address you used last year." }, { status: 400 });

  const camp = await lookupCampBySlug(campSlug);
  if (camp.status !== "found") return NextResponse.json({ error: "Open your camp's registration link and try again." }, { status: 404 });
  const sent = NextResponse.json({ ok: true });

  const db = createAdminClient();
  const guardian = await findReturningGuardian(db, camp.camp.id, email);
  if (!guardian) return sent;

  const now = Date.now();
  const since = new Date(now - RATE_WINDOW_MINUTES * 60_000).toISOString();
  const [{ count: toAddress }, { count: campWide }] = await Promise.all([
    db
      .from("outgoing_messages")
      .select("id", { count: "exact", head: true })
      .eq("camp_id", camp.camp.id)
      .eq("source_view", RETURNING_LINK_SOURCE)
      .gte("created_at", since)
      // A JSON string: supabase-js would turn an array into a Postgres array literal.
      .filter("recipients", "cs", JSON.stringify([{ email }])),
    db
      .from("outgoing_messages")
      .select("id", { count: "exact", head: true })
      .eq("camp_id", camp.camp.id)
      .eq("source_view", RETURNING_LINK_SOURCE)
      .gte("created_at", new Date(now - 60 * 60_000).toISOString()),
  ]);
  if ((toAddress ?? 0) >= PER_ADDRESS || (campWide ?? 0) >= PER_CAMP_HOURLY) return sent;

  const token = issueReturningLinkToken({ campId: camp.camp.id, familyId: guardian.familyId, guardianId: guardian.id, email });
  if (!token) {
    console.error("Returning family link: no signing secret configured");
    return sent;
  }

  // A family on the camp's own address (portal.<their site>) gets a link back to it.
  const host = request.headers.get("host");
  const origin = campSlugForHost(host) === camp.camp.slug ? `https://${host}` : siteOrigin(request);
  const invite = typeof body.invite === "string" && /^[A-Za-z0-9_-]{8,200}$/.test(body.invite) ? body.invite : null;
  const url = `${origin}${returningLinkOpenPath(token, camp.camp.slug, invite)}`;
  const message = returningLinkEmail({ campName: camp.camp.name, firstName: guardian.firstName, url });

  const stamp = new Date(now).toISOString();
  const recipients = [{ email, name: guardian.firstName, context: "Asked for their returning family link" }];
  // The stored copy leaves the link out: staff can see the outbox, and the link signs a family in.
  const { data: row, error } = await db
    .from("outgoing_messages")
    .insert({
      camp_id: camp.camp.id,
      subject: message.subject,
      body: message.storedBody,
      audience_label: "Returning family link",
      recipients,
      source_view: RETURNING_LINK_SOURCE,
      scheduled_for: stamp,
      status: "approved",
      approved_at: stamp,
    })
    .select("id, camp_id, subject, body, audience_label, recipients, source_view, scheduled_for, status")
    .single();
  if (error || !row) {
    console.error("Returning family link could not be queued:", error?.message);
    return sent;
  }

  const outcome = await sendMessage(db, { ...(row as unknown as OutgoingMessageRow), body: message.body });
  if (!outcome.ok) console.error("Returning family link did not send:", outcome.reason);
  return sent;
}

/** "Not you?" — forget the filled-in answers in this browser. */
export async function DELETE() {
  const response = NextResponse.json({ ok: true });
  response.cookies.set(RETURNING_SESSION_COOKIE, "", { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 0 });
  return response;
}
