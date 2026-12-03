/* eslint-disable @typescript-eslint/no-explicit-any */
import Link from "next/link";
import { requireArea } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import StaffHeader from "@/components/StaffHeader";
import { PageHeader, PageShell } from "@/components/ui";
import { STANDARD_TEMPLATES } from "@/lib/email";
import {
  AUTOMATIC_MESSAGES,
  isAutomaticMessageOn,
  loadAutomaticMessageSettings,
  type AutomaticMessage,
} from "@/lib/automatic-messages";
import { buildConfirmationMessages } from "@/lib/form-confirmation";
import { buildBalanceReminder, buildDocumentsReminder, buildPaymentReceipt, checkPaymentText } from "@/lib/family-payments";
import MessagesClient, { type MessageView } from "./MessagesClient";

export const dynamic = "force-dynamic";

/**
 * Every message the system sends on its own, so leadership can see who gets
 * what and when, edit the wording that lives in templates, and switch some off.
 */
export default async function AutomaticMessagesPage() {
  const membership = await requireArea("admin", "/admin/settings/messages");
  const supabase = (await createClient()) as any;

  const [{ data: camp }, { data: templates }, settings] = await Promise.all([
    supabase.from("camps").select("name, director_email").eq("id", membership.campId).maybeSingle(),
    supabase
      .from("email_templates")
      .select("code, subject, body")
      .eq("camp_id", membership.campId)
      .in("code", AUTOMATIC_MESSAGES.map((m) => m.templateCode).filter(Boolean)),
    loadAutomaticMessageSettings(supabase, membership.campId),
  ]);

  const campName: string = camp?.name ?? "Your camp";
  const contactEmail: string | null = camp?.director_email ?? null;
  const stored = new Map<string, { subject: string; body: string }>(
    ((templates ?? []) as { code: string; subject: string; body: string }[]).map((t) => [t.code, t]),
  );
  const samples = sampleTexts(campName, contactEmail);

  const messages: MessageView[] = AUTOMATIC_MESSAGES.map((m) => {
    const own = m.templateCode ? stored.get(m.templateCode) : undefined;
    const standard = m.templateCode ? STANDARD_TEMPLATES.find((t) => t.code === m.templateCode) : undefined;
    const text = own ?? standard ?? samples[m.id] ?? null;
    return {
      ...pick(m),
      subject: text?.subject ?? null,
      body: text?.body ?? null,
      editHref: m.templateCode ? `/admin/mail/templates?code=${encodeURIComponent(m.templateCode)}#template-${m.templateCode}` : null,
      usingDefault: Boolean(m.templateCode && !own),
      on: m.switchKey ? isAutomaticMessageOn(settings, m.switchKey) : null,
    };
  });

  return (
    <>
      <StaffHeader />
      <PageShell width="narrow">
        <PageHeader
          eyebrow="Camp settings"
          title="Automatic messages"
          description="Every email the system sends on its own: who gets it, when, and what it says. Edit the wording, or turn a message off."
          actions={
            <Link
              href={membership.role === "director" ? "/admin/settings" : "/admin"}
              className="inline-flex items-center rounded-lg border border-stone-200 bg-white px-3.5 py-2 text-xs font-bold text-stone-700 hover:bg-stone-50"
            >
              {membership.role === "director" ? "Back to Camp settings" : "Back to Director home"}
            </Link>
          }
        />
        <MessagesClient messages={messages} canToggle={membership.role === "director"} />
        <section className="mt-6 space-y-2 rounded-2xl border border-stone-200 bg-white p-5 text-sm text-stone-700">
          <h2 className="font-display text-base font-bold text-stone-900">Text messages</h2>
          <p>Camper Roster does not send any text messages today. Nothing goes out by text on its own.</p>
          <h2 className="pt-2 font-display text-base font-bold text-stone-900">Mail your team writes</h2>
          <p>
            Emails staff write in{" "}
            <Link href="/admin/mail" className="font-semibold text-forest-800 underline underline-offset-2">Family mail</Link>{" "}
            are not on this list. Each one waits for approval before it sends.
          </p>
        </section>
      </PageShell>
    </>
  );
}

function pick(m: AutomaticMessage) {
  return { id: m.id, name: m.name, to: m.to, when: m.when, channel: m.channel, approval: m.approval, textSource: m.textSource ?? null, switchKey: m.switchKey ?? null };
}

/**
 * The wording written into the app, shown with example names so leadership
 * can read it as a family would.
 */
function sampleTexts(campName: string, contactEmail: string | null): Record<string, { subject: string; body: string }> {
  const out: Record<string, { subject: string; body: string }> = {};
  const [alert] = buildConfirmationMessages({
    campName,
    directorEmail: "director@example.com",
    formTitle: "Camper Registration",
    fields: [{ field_key: "email", field_type: "email", display_order: 1 }],
    answers: { email: "parent@example.com" },
    sendReceipt: false,
  });
  if (alert) out.form_director_alert = { subject: alert.subject, body: alert.body };
  out.balance_reminder = buildBalanceReminder({
    campName,
    householdName: "Smith Family",
    camperNames: ["Sam Smith"],
    balanceCents: 25000,
    nextDueOn: null,
    onlinePayment: true,
    payUrl: "(their private pay link)",
    checkInstructions: checkPaymentText(campName, null),
    contactEmail,
  });
  out.documents_reminder = buildDocumentsReminder({
    campName,
    householdName: "Smith Family",
    campers: [{ name: "Sam Smith", missing: ["Medical form"], uploadUrl: "(their private upload link)" }],
    formsDueOn: null,
    contactEmail,
  });
  out.payment_receipt = buildPaymentReceipt({
    campName,
    householdName: "Smith Family",
    amountCents: 10000,
    camperNames: ["Sam Smith"],
    balanceCents: 15000,
    payUrl: "(their private pay link)",
  });
  return out;
}
