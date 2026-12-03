import { createAdminClient } from "@/lib/supabase/server";
import { tuitionPaymentsEnabled } from "@/lib/stripe";
import {
  buildBalanceReminder,
  buildDocumentsReminder,
  camperDisplayName,
  checkPaymentText,
  isPayToken,
  payPageUrl,
  selectReminderRecipients,
  type ComposedEmail,
  type GuardianContact,
  type ReminderCandidate,
} from "@/lib/family-payments";
import { siteUrlOrNull } from "@/lib/family-payments-server";
import type { Recipient } from "@/lib/email";
import { createUploadLinks, uploadLinkUrl } from "@/lib/upload-links";
import { isAutomaticMessageOn, loadAutomaticMessageSettings, switchedOffMessage } from "@/lib/automatic-messages";
import { isRequiredFor } from "@/lib/document-carry-over";
import { hasCamperConditions, loadCamperAnswers } from "@/lib/document-carry-over-server";
import { loadCampTemplate, type TemplateText } from "@/lib/message-templates";

/**
 * Reminders to families. The finance and documents pages call these when a
 * person presses the button, first to preview who would get it, then again to
 * queue it once they confirm. The documents plan is also used by the daily
 * scheduled run (document-reminder-schedule-server.ts) when a camp sets days
 * before and after its forms due date.
 */

type Db = ReturnType<typeof createAdminClient>;

export type ReminderKind = "balance" | "documents";

export type PlannedReminder = {
  familyId: string;
  householdName: string;
  recipients: Recipient[];
  email: ComposedEmail;
};

export type ReminderPlan = {
  messages: PlannedReminder[];
  unreachable: string[];
};

type CampInfo = { name: string; contactEmail: string | null; checkInstructions: string; template: TemplateText | null };

async function campInfo(db: Db, campId: string, kind: ReminderKind): Promise<CampInfo> {
  const [{ data: camp }, { data: check }, template] = await Promise.all([
    db.from("camps").select("name, director_email").eq("id", campId).maybeSingle(),
    db.from("camps").select("check_payment_instructions").eq("id", campId).maybeSingle(),
    // The camp's own wording from Camp settings > Automatic messages, if saved.
    loadCampTemplate(db, campId, [kind === "balance" ? "balance_reminder" : "documents_reminder"]),
  ]);
  const name = camp?.name ?? "Camp";
  return {
    name,
    contactEmail: camp?.director_email ?? null,
    checkInstructions: checkPaymentText(name, check?.check_payment_instructions),
    template,
  };
}

/** Stops a reminder the camp switched off in Camp settings > Automatic messages. */
async function requireSwitchedOn(db: Db, campId: string, kind: ReminderKind) {
  const settings = await loadAutomaticMessageSettings(db, campId);
  if (kind === "balance" && !isAutomaticMessageOn(settings, "balance_reminder")) {
    throw new Error(switchedOffMessage("Balance reminders"));
  }
  if (kind === "documents" && !isAutomaticMessageOn(settings, "documents_reminder")) {
    throw new Error(switchedOffMessage("Missing documents reminders"));
  }
}

async function activeSeason(db: Db, campId: string) {
  const { data } = await db
    .from("seasons")
    .select("id, forms_due_on")
    .eq("camp_id", campId)
    .eq("is_active", true)
    .limit(1)
    .maybeSingle();
  return data;
}

function groupBy<T>(rows: T[], key: (row: T) => string | null | undefined): Map<string, T[]> {
  const map = new Map<string, T[]>();
  for (const row of rows) {
    const k = key(row);
    if (!k) continue;
    const list = map.get(k) ?? [];
    list.push(row);
    map.set(k, list);
  }
  return map;
}

/**
 * Households in this camp's active season still carrying a balance — or, with
 * `invoiceId`, just that one household (any season, still only this camp).
 */
export async function planBalanceReminders(db: Db, campId: string, invoiceId?: string): Promise<ReminderPlan> {
  await requireSwitchedOn(db, campId, "balance");
  const camp = await campInfo(db, campId, "balance");

  let query = db
    .from("family_invoices")
    .select("id, family_id, total_due_cents, amount_paid_cents, families(household_name)")
    .eq("camp_id", campId);
  if (invoiceId) {
    query = query.eq("id", invoiceId);
  } else {
    const season = await activeSeason(db, campId);
    if (!season) return { messages: [], unreachable: [] };
    query = query.eq("season_id", season.id);
  }
  const { data: invoices, error } = await query;
  if (error) throw new Error(error.message);
  const rows = invoices ?? [];
  if (rows.length === 0) return { messages: [], unreachable: [] };

  const invoiceIds = rows.map((i) => i.id);
  const familyIds = [...new Set(rows.map((i) => i.family_id))];

  const [{ data: tokens }, { data: schedule }, { data: guardians }, { data: campers }] = await Promise.all([
    db.from("family_invoices").select("id, pay_token").in("id", invoiceIds),
    db
      .from("payment_schedule_items")
      .select("invoice_id, due_on")
      .in("invoice_id", invoiceIds)
      .in("status", ["scheduled", "late", "failed"])
      .order("due_on", { ascending: true }),
    db.from("guardians").select("family_id, email, first_name, last_name").eq("camp_id", campId).in("family_id", familyIds),
    db
      .from("campers")
      .select("family_id, preferred_name, legal_first_name, legal_last_name")
      .eq("camp_id", campId)
      .in("family_id", familyIds),
  ]);

  const tokenById = new Map((tokens ?? []).map((t) => [t.id, t.pay_token]));
  const nextDue = new Map<string, string>();
  for (const s of schedule ?? []) if (!nextDue.has(s.invoice_id)) nextDue.set(s.invoice_id, s.due_on);
  const guardiansByFamily = groupBy(guardians ?? [], (g) => g.family_id);
  const campersByFamily = groupBy(campers ?? [], (c) => c.family_id);
  const base = siteUrlOrNull();
  const online = tuitionPaymentsEnabled();

  const candidates: ReminderCandidate<{ balanceCents: number; invoiceId: string }>[] = rows.map((i) => {
    const rel = i.families as unknown as { household_name?: string } | { household_name?: string }[] | null;
    const householdName = (Array.isArray(rel) ? rel[0]?.household_name : rel?.household_name) ?? "Camp family";
    const balanceCents = Math.max(0, (i.total_due_cents ?? 0) - i.amount_paid_cents);
    return {
      familyId: i.family_id,
      householdName,
      guardians: (guardiansByFamily.get(i.family_id) ?? []) as GuardianContact[],
      eligible: balanceCents > 0,
      data: { balanceCents, invoiceId: i.id },
    };
  });

  const selection = selectReminderRecipients(candidates);
  return {
    unreachable: selection.unreachable.map((u) => u.householdName),
    messages: selection.families.map((f) => {
      const token = tokenById.get(f.data.invoiceId);
      return {
        familyId: f.familyId,
        householdName: f.householdName,
        recipients: f.recipients,
        email: buildBalanceReminder({
          campName: camp.name,
          householdName: f.householdName,
          camperNames: (campersByFamily.get(f.familyId) ?? []).map((c) => camperDisplayName(c)),
          balanceCents: f.data.balanceCents,
          nextDueOn: nextDue.get(f.data.invoiceId) ?? null,
          onlinePayment: online,
          payUrl: base && isPayToken(token) ? payPageUrl(base, token) : null,
          checkInstructions: camp.checkInstructions,
          contactEmail: camp.contactEmail,
          template: camp.template,
        }),
      };
    }),
  };
}

const INACTIVE_REGISTRATION = /cancel|withdraw|declin/i;

/**
 * Households with a camper still owing required paperwork, read from the
 * `registration_document_status` view and named item by item from the
 * document types and records.
 */
export async function planDocumentReminders(
  db: Db,
  campId: string,
  opts: {
    withUploadLinks?: boolean;
    /** Households already sent this reminder (the scheduled run), left out before any link is made. */
    skipHouseholds?: ReadonlySet<string>;
    /** YYYY-MM-DD; after the forms due date the reminder says the forms were due. Defaults to today (UTC). */
    today?: string;
  } = {},
): Promise<ReminderPlan> {
  await requireSwitchedOn(db, campId, "documents");
  const camp = await campInfo(db, campId, "documents");

  const { data: status, error } = await db
    .from("registration_document_status")
    .select("registration_id, camper_id, required_outstanding")
    .eq("camp_id", campId)
    .gt("required_outstanding", 0);
  if (error) throw new Error(error.message);
  const registrationIds = (status ?? []).map((s) => s.registration_id).filter((id): id is string => Boolean(id));
  if (registrationIds.length === 0) return { messages: [], unreachable: [] };

  const { data: registrations } = await db
    .from("registrations")
    .select("id, camper_id, guardian_id, status")
    .in("id", registrationIds);
  const live = (registrations ?? []).filter((r) => !INACTIVE_REGISTRATION.test(r.status ?? ""));
  const camperIds = [...new Set(live.map((r) => r.camper_id))];
  const registrationByCamper = new Map<string, string>();
  for (const r of live) if (!registrationByCamper.has(r.camper_id)) registrationByCamper.set(r.camper_id, r.id);
  if (camperIds.length === 0) return { messages: [], unreachable: [] };

  const [{ data: campers }, { data: types }, { data: records }, season] = await Promise.all([
    db
      .from("campers")
      .select("id, family_id, guardian_id, preferred_name, legal_first_name, legal_last_name")
      .in("id", camperIds),
    // "*" so required_when comes along once it is migrated, and nothing breaks before.
    db
      .from("document_types")
      .select("*")
      .eq("camp_id", campId)
      .eq("applies_to", "camper")
      .eq("is_required", true)
      .order("display_order"),
    db.from("document_records").select("camper_id, document_type_id, status").eq("camp_id", campId).in("camper_id", camperIds),
    activeSeason(db, campId),
  ]);

  const approved = new Set(
    (records ?? []).filter((r) => r.status === "approved").map((r) => `${r.camper_id}:${r.document_type_id}`),
  );
  // A type required only when an answer matches is owed by the campers whose answer does.
  const camperTypes = (types ?? []) as { id: string; name: string; is_required: boolean; applies_to: string; required_when?: unknown }[];
  const answersByCamper = hasCamperConditions(camperTypes) ? await loadCamperAnswers(db, campId, camperIds) : null;

  // A camper normally belongs to a family; one without falls back to its guardian.
  const householdKey = (c: { family_id: string | null; guardian_id: string }) => c.family_id ?? `guardian:${c.guardian_id}`;
  const byHousehold = new Map<string, { name: string; missing: string[]; registrationId: string | null }[]>();
  for (const c of campers ?? []) {
    const missing = camperTypes
      .filter((t) => isRequiredFor(t, answersByCamper?.get(c.id) ?? null) && !approved.has(`${c.id}:${t.id}`))
      .map((t) => t.name);
    if (missing.length === 0 || opts.skipHouseholds?.has(householdKey(c))) continue;
    const list = byHousehold.get(householdKey(c)) ?? [];
    list.push({ name: camperDisplayName(c) || "Your camper", missing, registrationId: registrationByCamper.get(c.id) ?? null });
    byHousehold.set(householdKey(c), list);
  }
  if (byHousehold.size === 0) return { messages: [], unreachable: [] };

  const familyIds = [...byHousehold.keys()].filter((k) => !k.startsWith("guardian:"));
  const guardianIds = [...byHousehold.keys()].filter((k) => k.startsWith("guardian:")).map((k) => k.slice(9));
  const [{ data: families }, { data: familyGuardians }, { data: soloGuardians }] = await Promise.all([
    familyIds.length
      ? db.from("families").select("id, household_name").in("id", familyIds)
      : Promise.resolve({ data: [] as { id: string; household_name: string }[] }),
    familyIds.length
      ? db.from("guardians").select("id, family_id, email, first_name, last_name").eq("camp_id", campId).in("family_id", familyIds)
      : Promise.resolve({ data: [] as { id: string; family_id: string | null; email: string; first_name: string; last_name: string }[] }),
    guardianIds.length
      ? db.from("guardians").select("id, family_id, email, first_name, last_name").in("id", guardianIds)
      : Promise.resolve({ data: [] as { id: string; family_id: string | null; email: string; first_name: string; last_name: string }[] }),
  ]);
  const householdNames = new Map((families ?? []).map((f) => [f.id, f.household_name]));
  const guardiansByFamily = groupBy(familyGuardians ?? [], (g) => g.family_id);
  const soloById = new Map((soloGuardians ?? []).map((g) => [g.id, g]));

  const candidates: ReminderCandidate<{ name: string; missing: string[]; registrationId: string | null }[]>[] = [
    ...byHousehold.entries(),
  ].map(
    ([key, list]) => {
      if (key.startsWith("guardian:")) {
        const g = soloById.get(key.slice(9));
        return {
          familyId: key,
          householdName: g ? `${g.first_name} ${g.last_name}`.trim() : "Camp family",
          guardians: g ? [g] : [],
          eligible: true,
          data: list,
        };
      }
      return {
        familyId: key,
        householdName: householdNames.get(key) ?? "Camp family",
        guardians: (guardiansByFamily.get(key) ?? []) as GuardianContact[],
        eligible: true,
        data: list,
      };
    },
  );

  const selection = selectReminderRecipients(candidates);
  const today = opts.today ?? new Date().toISOString().slice(0, 10);

  // Only when actually sending: each link is a fresh token (only its hash is
  // stored), so a preview must never mint one. Without a site origin, or if
  // the links cannot be saved, the reminder still goes out without them.
  const uploadUrlByRegistration = new Map<string, string>();
  const origin = opts.withUploadLinks ? siteUrlOrNull() : null;
  if (origin) {
    const registrationIdsToLink = selection.families.flatMap((f) =>
      f.data.map((c) => c.registrationId).filter((id): id is string => Boolean(id)),
    );
    try {
      for (const link of await createUploadLinks(db, campId, registrationIdsToLink)) {
        uploadUrlByRegistration.set(link.registrationId, uploadLinkUrl(origin, link.token));
      }
    } catch (linkError) {
      console.error("Documents reminder: upload links could not be created:", linkError);
    }
  }

  return {
    unreachable: selection.unreachable.map((u) => u.householdName),
    messages: selection.families.map((f) => ({
      familyId: f.familyId,
      householdName: f.householdName,
      recipients: f.recipients,
      email: buildDocumentsReminder({
        campName: camp.name,
        householdName: f.householdName,
        campers: f.data.map((c) => ({
          name: c.name,
          missing: c.missing,
          uploadUrl: c.registrationId ? uploadUrlByRegistration.get(c.registrationId) ?? null : null,
        })),
        formsDueOn: season?.forms_due_on ?? null,
        overdue: Boolean(season?.forms_due_on && season.forms_due_on < today),
        contactEmail: camp.contactEmail,
        template: camp.template,
      }),
    })),
  };
}

/** Queues one approved message per household; the mail dispatch cron posts them. */
export async function queueReminders(
  db: Db,
  campId: string,
  kind: ReminderKind,
  plan: ReminderPlan,
  approvedBy: string,
): Promise<number> {
  if (plan.messages.length === 0) return 0;
  const now = new Date().toISOString();
  const { error } = await db.from("outgoing_messages").insert(
    plan.messages.map((m) => ({
      camp_id: campId,
      subject: m.email.subject,
      body: m.email.body,
      audience_label: kind === "balance" ? "Balance reminder" : "Missing documents reminder",
      recipients: m.recipients,
      source_view: kind === "balance" ? "finance_balance_reminder" : "documents_reminder",
      scheduled_for: now,
      status: "approved",
      approved_by: approvedBy,
      approved_at: now,
    })),
  );
  if (error) throw new Error(error.message);
  return plan.messages.length;
}
