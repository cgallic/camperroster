/**
 * Medication orders and the doses they generate for the eMAR.
 *
 * An order says "this drug, this dose, at these local times, from this date to
 * that date". The nurse's screen works on emar_logs rows, one per scheduled
 * dose, so an order is expanded here into the exact instants those doses fall
 * on. Times are the camp's wall clock, carried as an IANA zone (the nurse's
 * browser zone when the order is written), so 08:00 means 08:00 at camp on a
 * daylight-saving day as well as any other.
 *
 * Pure functions only; the API route does the database work.
 */

export const MEDICATION_SOURCES = ["prescribed", "parent_supplied"] as const;
export type MedicationSource = (typeof MEDICATION_SOURCES)[number];

/** A camp week is days, not months; this keeps a typo from writing a year of rows. */
export const MAX_ORDER_DAYS = 120;
export const MAX_TIMES_PER_DAY = 8;

export type MedicationOrderInput = {
  camperId: string;
  medicationName: string;
  dosage: string;
  route: string | null;
  times: string[];
  timezone: string;
  startDate: string;
  endDate: string;
  source: MedicationSource;
  prescriber: string | null;
  notes: string | null;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const HH_MM = /^([01]\d|2[0-3]):([0-5]\d)$/;

function text(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, max) : null;
}

export function isValidIsoDate(value: unknown): value is string {
  if (typeof value !== "string" || !ISO_DATE.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

export function isValidTimeZone(zone: unknown): zone is string {
  if (typeof zone !== "string" || !zone || zone.length > 64) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}

/** "8:00", "08:00", " 21:30 " -> sorted, de-duplicated "HH:MM" strings, or null if any is malformed. */
export function normalizeTimes(raw: unknown): string[] | null {
  const list = Array.isArray(raw) ? raw : typeof raw === "string" ? raw.split(",") : null;
  if (!list) return null;
  const out = new Set<string>();
  for (const item of list) {
    if (typeof item !== "string") return null;
    const trimmed = item.trim();
    if (!trimmed) continue;
    const padded = /^\d:\d{2}$/.test(trimmed) ? `0${trimmed}` : trimmed;
    if (!HH_MM.test(padded)) return null;
    out.add(padded);
  }
  return [...out].sort();
}

export function daysInclusive(startDate: string, endDate: string): number {
  const ms = Date.parse(`${endDate}T00:00:00Z`) - Date.parse(`${startDate}T00:00:00Z`);
  return Math.round(ms / 86_400_000) + 1;
}

/** Validates a create or edit body; an edit sends the whole order again. */
export function validateMedicationOrder(
  body: Record<string, unknown>,
): { ok: true; value: MedicationOrderInput } | { ok: false; error: string } {
  const camperId = typeof body.camperId === "string" ? body.camperId : "";
  if (!UUID.test(camperId)) return { ok: false, error: "Choose a registered camper." };

  const medicationName = text(body.medicationName, 200);
  if (!medicationName) return { ok: false, error: "Enter the medication name." };
  const dosage = text(body.dosage, 200);
  if (!dosage) return { ok: false, error: "Enter the dose (for example 10 mg or 1 tablet)." };

  const times = normalizeTimes(body.times);
  if (!times) return { ok: false, error: "Times must look like 08:00 or 20:30." };
  if (times.length === 0) return { ok: false, error: "Add at least one time of day." };
  if (times.length > MAX_TIMES_PER_DAY) return { ok: false, error: `No more than ${MAX_TIMES_PER_DAY} times a day.` };

  const timezone = isValidTimeZone(body.timezone) ? body.timezone : "UTC";

  if (!isValidIsoDate(body.startDate)) return { ok: false, error: "Enter a start date." };
  if (!isValidIsoDate(body.endDate)) return { ok: false, error: "Enter an end date." };
  const startDate = body.startDate;
  const endDate = body.endDate;
  if (endDate < startDate) return { ok: false, error: "The end date is before the start date." };
  if (daysInclusive(startDate, endDate) > MAX_ORDER_DAYS) {
    return { ok: false, error: `An order can cover at most ${MAX_ORDER_DAYS} days.` };
  }

  const source: MedicationSource = body.source === "parent_supplied" ? "parent_supplied" : "prescribed";

  return {
    ok: true,
    value: {
      camperId,
      medicationName,
      dosage,
      route: text(body.route, 100),
      times,
      timezone,
      startDate,
      endDate,
      source,
      prescriber: text(body.prescriber, 200),
      notes: text(body.notes, 1000),
    },
  };
}

/** Offset of `zone` from UTC at `instant`, in minutes (positive east of Greenwich). */
function zoneOffsetMinutes(instant: number, zone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: zone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(new Date(instant));
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
  return Math.round((asUtc - instant) / 60_000);
}

/** Wall-clock `date` + `time` in `zone` -> the UTC instant, as an ISO string. */
export function zonedTimeToUtcIso(date: string, time: string, zone: string): string {
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  const naive = Date.UTC(y, m - 1, d, hh, mm);
  // Two passes settle the offset across a DST change.
  let instant = naive - zoneOffsetMinutes(naive, zone) * 60_000;
  instant = naive - zoneOffsetMinutes(instant, zone) * 60_000;
  return new Date(instant).toISOString();
}

function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/**
 * Every dose instant the order calls for, oldest first. With `after`, only
 * doses strictly later than it — used when an order is edited mid-week so
 * the doses already due (given or missed) stay exactly as recorded.
 */
export function buildDoseSchedule(
  order: Pick<MedicationOrderInput, "startDate" | "endDate" | "times" | "timezone">,
  opts: { after?: Date } = {},
): string[] {
  const days = Math.min(daysInclusive(order.startDate, order.endDate), MAX_ORDER_DAYS);
  const after = opts.after?.getTime();
  const out: string[] = [];
  for (let i = 0; i < days; i += 1) {
    const date = addDays(order.startDate, i);
    for (const time of order.times) {
      const iso = zonedTimeToUtcIso(date, time, order.timezone);
      if (after === undefined || Date.parse(iso) > after) out.push(iso);
    }
  }
  return out.sort();
}

/** What the eMAR card shows as the dose: "10 mg · by mouth". */
export function doseLabel(dosage: string, route: string | null): string {
  return route ? `${dosage} · ${route}` : dosage;
}
