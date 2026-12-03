import { matches, normalizeFlagRule, type FlagRule } from "./form-flags.ts";
import type { AnswerValue, FormAnswers } from "./forms.ts";

/**
 * Paperwork that carries from one season to the next, and paperwork a camper
 * only owes when an answer calls for it.
 *
 * 1. Volunteer clearances (PGC, VIRTUS, background check) last five years, so
 *    a returning volunteer's new application sees the records on their older
 *    one, matched by email inside the same camp.
 * 2. A returning family can keep last year's file (an insurance card) for this
 *    season; the kept row points at the same file and says where it came from.
 * 3. A document type can be required only when a form answer matches, read
 *    with the same matcher as flagged answers (src/lib/form-flags.ts).
 *
 * Pure functions over plain rows; callers pass only one camp's rows.
 */

// ---------------------------------------------------------------------------
// 1. Same volunteer across applications
// ---------------------------------------------------------------------------

export type ApplicationRef = { id: string; email: string | null };

/** The person an application belongs to: its email, or the application alone without one. */
function personKeys(applications: ApplicationRef[]): Map<string, string> {
  const keys = new Map<string, string>();
  for (const app of applications) {
    const email = (app.email ?? "").trim().toLowerCase();
    keys.set(app.id, email ? `email:${email}` : `id:${app.id}`);
  }
  return keys;
}

/**
 * Each application's records, plus the records on any other application in the
 * same camp with the same email. A volunteer's 2027 application still sees the
 * PGC and background check filed on their 2026 one.
 */
export function recordsByApplication<R extends { staff_application_id: string | null }>(
  applications: ApplicationRef[],
  records: R[],
): Map<string, R[]> {
  const personKey = personKeys(applications);
  const byPerson = new Map<string, R[]>();
  for (const record of records) {
    if (!record.staff_application_id) continue;
    const key = personKey.get(record.staff_application_id) ?? `id:${record.staff_application_id}`;
    const list = byPerson.get(key) ?? [];
    list.push(record);
    byPerson.set(key, list);
  }
  const result = new Map<string, R[]>();
  for (const app of applications) result.set(app.id, byPerson.get(personKey.get(app.id)!) ?? []);
  return result;
}

export type VolunteerRecord = {
  document_type_id: string;
  staff_application_id: string | null;
  status: string;
  expires_on: string | null;
};

/**
 * Whether a record covers its document for `applicationId`. The application's
 * own approved record counts, as it always has (a lapse before camp shows in
 * "Expiring soon"). One borrowed from another application of the same person
 * counts only when approved and still good on `cutoff` (Aug 1 of the camp
 * year, see clearanceCutoff), so an old clearance never hides a renewal.
 */
export function coversDocument(record: VolunteerRecord, applicationId: string, cutoff: string | null): boolean {
  if (record.status !== "approved") return false;
  if (record.staff_application_id === applicationId) return true;
  return !record.expires_on || !cutoff || record.expires_on.slice(0, 10) >= cutoff;
}

/**
 * Per document type, the record that covers it for this application: its own
 * first, otherwise one carried over from another application. Records passed
 * are this person's (see recordsByApplication).
 */
export function coveringRecords<R extends VolunteerRecord>(
  applicationId: string,
  records: R[],
  cutoff: string | null,
): Map<string, R> {
  const out = new Map<string, R>();
  for (const r of records) {
    if (!coversDocument(r, applicationId, cutoff)) continue;
    const current = out.get(r.document_type_id);
    if (!current || (current.staff_application_id !== applicationId && r.staff_application_id === applicationId)) {
      out.set(r.document_type_id, r);
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// 2. Keeping last season's file
// ---------------------------------------------------------------------------

export type SeasonedRecord = {
  id: string;
  document_type_id: string;
  season_id: string | null;
  status: string;
  file_path: string | null;
  updated_at?: string | null;
};

/**
 * A record belongs to this season when it names the active season. A record
 * with no season predates seasons and is treated as current, so nothing
 * already on file is reopened.
 */
export function isThisSeason(record: { season_id: string | null }, activeSeasonId: string | null): boolean {
  return !activeSeasonId || !record.season_id || record.season_id === activeSeasonId;
}

/**
 * The files a returning family can keep, per document type: the newest
 * approved record with a file from an earlier season, offered only while this
 * season has no record of that type yet.
 */
export function carryOverOffers<R extends SeasonedRecord>(records: R[], activeSeasonId: string | null): Map<string, R> {
  if (!activeSeasonId) return new Map();
  const hasThisSeason = new Set(records.filter((r) => isThisSeason(r, activeSeasonId)).map((r) => r.document_type_id));
  const offers = new Map<string, R>();
  for (const r of records) {
    if (isThisSeason(r, activeSeasonId) || hasThisSeason.has(r.document_type_id)) continue;
    if (r.status !== "approved" || !r.file_path) continue;
    const current = offers.get(r.document_type_id);
    if (!current || (r.updated_at ?? "") > (current.updated_at ?? "")) offers.set(r.document_type_id, r);
  }
  return offers;
}

/** The label staff see on a kept or borrowed document. */
export function carriedOverLabel(year: number | string | null | undefined): string {
  return year ? `Carried over from ${year}` : "Carried over from last year";
}

// ---------------------------------------------------------------------------
// 3. Required only when an answer matches
// ---------------------------------------------------------------------------

/** Stored on document_types.required_when: a question key plus a flag rule. */
export type RequiredWhen = { field_key: string } & FlagRule;

/** Reads required_when defensively; anything unusable means "no condition". */
export function normalizeRequiredWhen(raw: unknown): RequiredWhen | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const fieldKey = (raw as { field_key?: unknown }).field_key;
  if (typeof fieldKey !== "string" || !fieldKey.trim()) return null;
  const rule = normalizeFlagRule(raw);
  if (!rule) return null;
  return { field_key: fieldKey.trim(), ...rule };
}

function unanswered(value: AnswerValue | undefined): boolean {
  if (value === null || value === undefined) return true;
  if (typeof value === "string") return value.trim() === "";
  if (Array.isArray(value)) return value.length === 0;
  return false;
}

/**
 * Whether this camper owes the document. A type with a condition is owed only
 * when the camper's answer matches it. With no answers on file, or no answer
 * to that question, it stays owed: paperwork is never waived on a guess.
 */
export function isRequiredFor(
  type: { is_required: boolean; required_when?: unknown },
  answers: FormAnswers | null | undefined,
): boolean {
  if (!type.is_required) return false;
  const rule = normalizeRequiredWhen(type.required_when);
  if (!rule) return true;
  const value = answers?.[rule.field_key];
  if (unanswered(value)) return true;
  return matches(rule, value as AnswerValue);
}

/** One plain line for the settings page, e.g. `Only when "Prescription medication" is Yes`. */
export function describeRequiredWhen(rule: RequiredWhen | null, questionLabel?: string | null): string {
  if (!rule) return "Required for every camper";
  const question = `"${(questionLabel ?? "").trim() || rule.field_key}"`;
  if (rule.op === "any") return `Only when ${question} has an answer`;
  if (rule.op === "eq") return `Only when ${question} is ${rule.value}`;
  return rule.values.length ? `Only when ${question} is ${rule.values.join(" or ")}` : `Only when ${question} matches`;
}
