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
import { TEMPLATE_SPECS, templateSpec, type TemplateText } from "@/lib/message-templates";
import { previewMessage } from "@/lib/message-previews";
import { describeSchedule } from "@/lib/document-reminder-schedule";
import { loadDocumentReminderSchedule } from "@/lib/document-reminder-schedule-server";
import MessagesClient, { type MessageView } from "./MessagesClient";

export const dynamic = "force-dynamic";

/**
 * Every message the system sends on its own, so leadership can see who gets
 * what, what sets it off and when, read it as a family would, edit the
 * wording, and switch some off.
 */
export default async function AutomaticMessagesPage() {
  const membership = await requireArea("admin", "/admin/settings/messages");
  const supabase = (await createClient()) as any;

  const [{ data: camp }, { data: templates }, settings, schedule, { data: season }] = await Promise.all([
    supabase.from("camps").select("name, director_email").eq("id", membership.campId).maybeSingle(),
    supabase
      .from("email_templates")
      .select("code, subject, body")
      .eq("camp_id", membership.campId)
      .in("code", TEMPLATE_SPECS.map((s) => s.code)),
    loadAutomaticMessageSettings(supabase, membership.campId),
    loadDocumentReminderSchedule(supabase, membership.campId),
    supabase
      .from("seasons")
      .select("forms_due_on")
      .eq("camp_id", membership.campId)
      .eq("is_active", true)
      .limit(1)
      .maybeSingle(),
  ]);

  const campName: string = camp?.name ?? "Your camp";
  const contactEmail: string | null = camp?.director_email ?? null;
  const ctx = { campName, contactEmail };
  const stored = new Map<string, TemplateText>(
    ((templates ?? []) as { code: string; subject: string; body: string }[])
      .filter((t) => t.subject?.trim() && t.body?.trim())
      .map((t) => [t.code, { subject: t.subject, body: t.body }]),
  );
  const standard = (code: string): TemplateText | null => STANDARD_TEMPLATES.find((t) => t.code === code) ?? null;
  const formsDueOn: string | null = season?.forms_due_on ?? null;
  const nameOf = (id: string) => AUTOMATIC_MESSAGES.find((m) => m.id === id || m.templateCode === id)?.name ?? id;

  const messages: MessageView[] = AUTOMATIC_MESSAGES.map((m) => {
    const spec = m.templateCode ? templateSpec(m.templateCode) : undefined;
    const own = m.templateCode ? stored.get(m.templateCode) ?? null : null;
    const fallback = m.fallbackCode ? stored.get(m.fallbackCode) ?? null : null;
    // What actually goes out today: the camp's own, then the camp-wide one, then the standard text.
    const live = own ?? fallback;
    const preview = spec ? previewMessage(spec.code, live, ctx) : directorAlertPreview(m, campName);
    const starter = own ?? spec?.starter ?? (m.templateCode ? standard(m.templateCode) : null) ?? fallback ?? (m.fallbackCode ? standard(m.fallbackCode) : null);

    let wordingNote: string | null = null;
    if (spec && !own) {
      wordingNote = m.fallbackCode
        ? `Not saved for this group yet. It sends the ${nameOf(m.fallbackCode)} wording until you save one.`
        : "Not changed yet. It sends the standard wording until you save your own.";
    }

    return {
      id: m.id,
      name: m.name,
      to: m.to,
      trigger: m.trigger,
      when: m.scheduled ? describeSchedule(schedule, formsDueOn) : m.when,
      channel: m.channel,
      approval: m.approval,
      textSource: m.sameWordingAs ? `Uses the same wording as ${nameOf(m.sameWordingAs)}. Edit it there.` : m.textSource ?? null,
      switchKey: m.switchKey ?? null,
      on: m.switchKey ? isAutomaticMessageOn(settings, m.switchKey) : null,
      preview,
      editor:
        spec && starter
          ? {
              code: spec.code,
              placeholders: [...spec.placeholders],
              draft: starter,
              standard: spec.starter ?? standard(spec.code) ?? (m.fallbackCode ? standard(m.fallbackCode) : null) ?? starter,
            }
          : null,
      wordingNote,
      schedule: m.scheduled ? { daysBefore: schedule.daysBefore, daysAfter: schedule.daysAfter, formsDueOn } : null,
    };
  });

  return (
    <>
      <StaffHeader />
      <PageShell width="narrow">
        <PageHeader
          eyebrow="Camp settings"
          title="Automatic messages"
          description="Every email the system sends on its own: who gets it, what sets it off, when it goes out, and what it says. Preview a message, edit the wording, or turn it off."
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

/** The staff alert's built-in wording, shown with an example form. */
function directorAlertPreview(m: AutomaticMessage, campName: string) {
  if (m.id !== "form_director_alert") return null;
  const [alert] = buildConfirmationMessages({
    campName,
    directorEmail: "director@example.com",
    formTitle: "Camper Registration",
    fields: [{ field_key: "email", field_type: "email", display_order: 1 }],
    answers: { email: "parent@example.com" },
    sendReceipt: false,
  });
  return alert ? { subject: alert.subject, body: alert.body, unfilled: [] } : null;
}
