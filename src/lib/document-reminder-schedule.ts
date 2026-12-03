/**
 * When the automatic missing-documents reminders go out: N days before the
 * season's forms due date and N days after it. Both are off until a camp sets
 * them (camps.document_reminder_days_before / _after, null = off).
 *
 * Pure date logic so it can be tested without a clock or a database. Dates
 * are plain YYYY-MM-DD strings, read as calendar days.
 */

export const MAX_REMINDER_DAYS = 60;

/** How long an "after" reminder keeps trying once its day has come, so a missed run still sends it. */
export const AFTER_REMINDER_WINDOW_DAYS = 7;

export type DocumentReminderSchedule = { daysBefore: number | null; daysAfter: number | null };

export type ReminderPointKind = "before" | "after";

export type ReminderPoint = {
  kind: ReminderPointKind;
  days: number;
  /** The first day it can go out. */
  sendOn: string;
  /**
   * What a send is recorded under. It names the due date, so moving the date
   * gives families a fresh reminder instead of silently skipping them.
   */
  key: string;
};

/** A whole number of days from 1 to 60, or null (off). Blank, 0 and junk all mean off. */
export function normalizeReminderDays(raw: unknown): number | null {
  if (raw === null || raw === undefined || raw === "") return null;
  const n = typeof raw === "number" ? raw : Number(String(raw).trim());
  if (!Number.isInteger(n) || n < 1 || n > MAX_REMINDER_DAYS) return null;
  return n;
}

export function normalizeSchedule(raw: { daysBefore?: unknown; daysAfter?: unknown } | null | undefined): DocumentReminderSchedule {
  return { daysBefore: normalizeReminderDays(raw?.daysBefore), daysAfter: normalizeReminderDays(raw?.daysAfter) };
}

export function isScheduleOn(schedule: DocumentReminderSchedule): boolean {
  return schedule.daysBefore !== null || schedule.daysAfter !== null;
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;

export function isIsoDate(value: unknown): value is string {
  if (typeof value !== "string" || !DATE.test(value)) return false;
  return !Number.isNaN(Date.parse(`${value}T00:00:00Z`));
}

/** The calendar date `days` after `date` (negative for before). */
export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Every reminder this schedule sets for the due date, before first. */
export function reminderPoints(formsDueOn: string | null | undefined, schedule: DocumentReminderSchedule): ReminderPoint[] {
  if (!isIsoDate(formsDueOn)) return [];
  const points: ReminderPoint[] = [];
  if (schedule.daysBefore !== null) {
    points.push({
      kind: "before",
      days: schedule.daysBefore,
      sendOn: addDays(formsDueOn, -schedule.daysBefore),
      key: `before:${schedule.daysBefore}:${formsDueOn}`,
    });
  }
  if (schedule.daysAfter !== null) {
    points.push({
      kind: "after",
      days: schedule.daysAfter,
      sendOn: addDays(formsDueOn, schedule.daysAfter),
      key: `after:${schedule.daysAfter}:${formsDueOn}`,
    });
  }
  return points;
}

/**
 * The reminders that should go out on `today`. A "before" reminder is live
 * from its day until the due date itself, an "after" reminder for a week from
 * its day. Each household still gets it only once (the send record decides
 * that), so a daily run may see the same point several days in a row.
 */
export function duePoints(
  today: string,
  formsDueOn: string | null | undefined,
  schedule: DocumentReminderSchedule,
): ReminderPoint[] {
  if (!isIsoDate(today) || !isIsoDate(formsDueOn)) return [];
  return reminderPoints(formsDueOn, schedule).filter((p) => {
    if (today < p.sendOn) return false;
    if (p.kind === "before") return today < formsDueOn;
    return today < addDays(p.sendOn, AFTER_REMINDER_WINDOW_DAYS);
  });
}

function days(n: number): string {
  return `${n} day${n === 1 ? "" : "s"}`;
}

/** Plain wording for the messages map, e.g. "7 days before the forms due date (2027-06-01), and 3 days after". */
export function describeSchedule(schedule: DocumentReminderSchedule, formsDueOn: string | null | undefined): string {
  if (!isScheduleOn(schedule)) return "Off. Nothing goes out on a schedule.";
  const parts: string[] = [];
  if (schedule.daysBefore !== null) parts.push(`${days(schedule.daysBefore)} before`);
  if (schedule.daysAfter !== null) parts.push(`${days(schedule.daysAfter)} after`);
  const due = isIsoDate(formsDueOn) ? `the forms due date (${formsDueOn})` : "the forms due date";
  const when = parts.length === 2 ? `${parts[0]} ${due}, and ${parts[1]}` : `${parts[0]} ${due}`;
  const points = reminderPoints(formsDueOn, schedule);
  const dates = points.length ? ` Goes out on ${points.map((p) => p.sendOn).join(" and ")}.` : " The active season has no forms due date yet, so nothing goes out.";
  return `${when[0].toUpperCase()}${when.slice(1)}, to households still missing required paperwork.${dates}`;
}
