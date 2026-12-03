/* eslint-disable @typescript-eslint/no-explicit-any */
import type { createAdminClient } from "@/lib/supabase/server";
import { isAutomaticMessageOn, loadAutomaticMessageSettings } from "@/lib/automatic-messages";
import { duePoints, normalizeSchedule, type DocumentReminderSchedule } from "@/lib/document-reminder-schedule";
import { planDocumentReminders } from "@/lib/reminders-server";

/**
 * The daily scheduled run for missing-documents reminders. For each camp that
 * set days before and/or after its forms due date, it queues one approved
 * message per household still missing paperwork, through the same
 * outgoing_messages outbox the mail dispatch cron sends from.
 *
 * Each household gets each reminder point once: a row in
 * document_reminder_sends is claimed (unique per camp, season, point and
 * household) before the message is queued, and released again if queueing
 * fails, so a rerun the same day sends nothing twice.
 */

type Db = ReturnType<typeof createAdminClient>;

export type ScheduledRunResult = {
  camps: number;
  queued: number;
  /** Set when the database has no schedule columns yet (migration not applied). */
  notSetUp?: boolean;
  errors: { campId: string; reason: string }[];
};

/** The camp's schedule; a database without the columns reads as off. */
export async function loadDocumentReminderSchedule(db: any, campId: string): Promise<DocumentReminderSchedule> {
  try {
    const { data, error } = await db
      .from("camps")
      .select("document_reminder_days_before, document_reminder_days_after")
      .eq("id", campId)
      .maybeSingle();
    if (error) return { daysBefore: null, daysAfter: null };
    return normalizeSchedule({ daysBefore: data?.document_reminder_days_before, daysAfter: data?.document_reminder_days_after });
  } catch {
    return { daysBefore: null, daysAfter: null };
  }
}

export async function runScheduledDocumentReminders(db: Db, today: string): Promise<ScheduledRunResult> {
  const sdb = db as any;
  const { data: camps, error } = await sdb
    .from("camps")
    .select("id, document_reminder_days_before, document_reminder_days_after")
    .or("document_reminder_days_before.not.is.null,document_reminder_days_after.not.is.null");
  if (error) return { camps: 0, queued: 0, notSetUp: true, errors: [] };

  const result: ScheduledRunResult = { camps: 0, queued: 0, errors: [] };
  for (const camp of (camps ?? []) as { id: string; document_reminder_days_before: unknown; document_reminder_days_after: unknown }[]) {
    try {
      const queued = await runForCamp(
        db,
        camp.id,
        normalizeSchedule({ daysBefore: camp.document_reminder_days_before, daysAfter: camp.document_reminder_days_after }),
        today,
      );
      result.camps += 1;
      result.queued += queued;
    } catch (err) {
      result.errors.push({ campId: camp.id, reason: err instanceof Error ? err.message : String(err) });
    }
  }
  return result;
}

async function runForCamp(db: Db, campId: string, schedule: DocumentReminderSchedule, today: string): Promise<number> {
  const sdb = db as any;
  // The same switch as the button on the Documents page.
  if (!isAutomaticMessageOn(await loadAutomaticMessageSettings(db, campId), "documents_reminder")) return 0;

  const { data: season } = await db
    .from("seasons")
    .select("id, forms_due_on")
    .eq("camp_id", campId)
    .eq("is_active", true)
    .limit(1)
    .maybeSingle();
  if (!season) return 0;

  let queued = 0;
  for (const point of duePoints(today, season.forms_due_on, schedule)) {
    const { data: sent, error: sentError } = await sdb
      .from("document_reminder_sends")
      .select("household_key")
      .eq("camp_id", campId)
      .eq("season_id", season.id)
      .eq("reminder_key", point.key);
    if (sentError) throw new Error(sentError.message);
    const already = new Set<string>(((sent ?? []) as { household_key: string }[]).map((r) => r.household_key));

    const plan = await planDocumentReminders(db, campId, { withUploadLinks: true, skipHouseholds: already, today });
    if (plan.messages.length === 0) continue;

    // Claim first. A household another run already claimed is not returned
    // here and gets nothing from this run.
    const { data: claimed, error: claimError } = await sdb
      .from("document_reminder_sends")
      .upsert(
        plan.messages.map((m) => ({
          camp_id: campId,
          season_id: season.id,
          reminder_key: point.key,
          household_key: m.familyId,
        })),
        { onConflict: "camp_id,season_id,reminder_key,household_key", ignoreDuplicates: true },
      )
      .select("id, household_key");
    if (claimError) throw new Error(claimError.message);
    const claimIdByHousehold = new Map<string, string>(
      ((claimed ?? []) as { id: string; household_key: string }[]).map((r) => [r.household_key, r.id]),
    );
    const messages = plan.messages.filter((m) => claimIdByHousehold.has(m.familyId));
    if (messages.length === 0) continue;

    const now = new Date().toISOString();
    const { data: inserted, error: queueError } = await sdb
      .from("outgoing_messages")
      .insert(
        messages.map((m) => ({
          camp_id: campId,
          subject: m.email.subject,
          body: m.email.body,
          audience_label: point.kind === "before" ? "Missing documents reminder (before due date)" : "Missing documents reminder (after due date)",
          recipients: m.recipients,
          source_view: "documents_reminder_scheduled",
          scheduled_for: now,
          status: "approved",
          approved_at: now,
        })),
      )
      .select("id");
    if (queueError) {
      // Release the claims so tomorrow's run can try these households again.
      await sdb.from("document_reminder_sends").delete().in("id", [...claimIdByHousehold.values()]);
      throw new Error(queueError.message);
    }

    // Record which message each household got. Rows come back in insert order.
    const ids = ((inserted ?? []) as { id: string }[]).map((r) => r.id);
    await Promise.all(
      messages.map((m, i) =>
        ids[i]
          ? sdb.from("document_reminder_sends").update({ outgoing_message_id: ids[i] }).eq("id", claimIdByHousehold.get(m.familyId))
          : null,
      ),
    );
    queued += messages.length;
  }
  return queued;
}
