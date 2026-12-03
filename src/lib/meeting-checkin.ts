/**
 * Sign-in for the volunteer mandatory meeting, and the paperwork check that
 * goes with it. The camp wants two things confirmed at the door: the person is
 * there, and every required document is in.
 *
 * Pure functions over plain rows, so the rule is testable without Supabase.
 * "In" means approved and not expired, the same bar the documents dashboard
 * holds: submitted is not approved.
 */

export type VolunteerKind = "teen_volunteer" | "adult_volunteer";

export type MeetingDocType = { id: string; name: string; applies_to: string; is_required: boolean };
export type MeetingDocRecord = {
  document_type_id: string;
  staff_application_id: string | null;
  status: string;
  expires_on: string | null;
};

export type MeetingRosterRow = {
  id: string;
  name: string;
  kind: VolunteerKind;
  role: string | null;
  signedInAt: string | null;
  docsComplete: boolean;
  outstanding: string[];
};

export const MEETING_FILTERS = ["all", "missing_docs", "not_signed_in"] as const;
export type MeetingFilter = (typeof MEETING_FILTERS)[number];

export const MEETING_FILTER_LABELS: Record<MeetingFilter, string> = {
  all: "Everyone",
  missing_docs: "Missing documents",
  not_signed_in: "Not signed in",
};

/** Application statuses that mean the person is not coming. */
const NOT_EXPECTED = new Set(["rejected", "declined", "withdrawn", "denied", "inactive", "past_volunteer"]);

export function isExpectedVolunteer(status: string | null | undefined): boolean {
  return !NOT_EXPECTED.has((status ?? "").trim().toLowerCase());
}

/**
 * Teen or adult, by age on `asOf`. No birth date reads as adult, because the
 * adult list (background check, PGC, VIRTUS) is the stricter one to miss.
 */
export function volunteerKind(birthDate: string | null | undefined, asOf: Date): VolunteerKind {
  if (!birthDate) return "adult_volunteer";
  const birth = new Date(`${birthDate.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(birth.getTime())) return "adult_volunteer";
  let age = asOf.getUTCFullYear() - birth.getUTCFullYear();
  const beforeBirthday =
    asOf.getUTCMonth() < birth.getUTCMonth() ||
    (asOf.getUTCMonth() === birth.getUTCMonth() && asOf.getUTCDate() < birth.getUTCDate());
  if (beforeBirthday) age -= 1;
  return age < 18 ? "teen_volunteer" : "adult_volunteer";
}

/**
 * The required documents this person still owes, in the camp's display order
 * (the caller passes types already ordered). Each entry names the document and,
 * when a record exists, why it does not count yet.
 */
export function outstandingDocuments(
  kind: VolunteerKind,
  types: MeetingDocType[],
  records: MeetingDocRecord[],
  today: string,
  renewBy?: string,
): string[] {
  const owed = types.filter((t) => t.is_required && t.applies_to === kind);
  const outstanding: string[] = [];
  for (const type of owed) {
    const mine = records.filter((r) => r.document_type_id === type.id);
    const approvedThrough = (date: string) =>
      mine.some((r) => r.status === "approved" && (!r.expires_on || r.expires_on.slice(0, 10) >= date));
    if (approvedThrough(renewBy && renewBy > today ? renewBy : today)) continue;
    if (renewBy && approvedThrough(today)) {
      // Good today, but it lapses before camp: the person has to renew it.
      outstanding.push(`${type.name} (renew by ${shortDate(renewBy)})`);
      continue;
    }
    const approvedButLapsed = mine.some((r) => r.status === "approved" || r.status === "expired");
    const latest = mine.find((r) => r.status === "submitted") ?? mine.find((r) => r.status === "rejected");
    const reason = approvedButLapsed ? "expired" : latest?.status;
    outstanding.push(reason ? `${type.name} (${reason})` : type.name);
  }
  return outstanding;
}

/**
 * Background checks and PGC must still be good on Aug 1 of the camp year, so
 * one that lapses in July has to be renewed before camp, not at the door.
 */
export function clearanceCutoff(seasonYear: number): string {
  return `${seasonYear}-08-01`;
}

function shortDate(iso: string): string {
  return new Date(`${iso.slice(0, 10)}T00:00:00Z`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

/**
 * Each application's records, plus the records on any other application in the
 * same camp with the same email. Clearances last five years, so a volunteer's
 * 2027 application still sees the PGC and background check filed on their 2026
 * one. The caller passes only this camp's applications and records.
 */
export function recordsByApplication(
  applications: { id: string; email: string | null }[],
  records: MeetingDocRecord[],
): Map<string, MeetingDocRecord[]> {
  const personKey = new Map<string, string>();
  for (const app of applications) {
    const email = (app.email ?? "").trim().toLowerCase();
    personKey.set(app.id, email ? `email:${email}` : `id:${app.id}`);
  }
  const byPerson = new Map<string, MeetingDocRecord[]>();
  for (const record of records) {
    if (!record.staff_application_id) continue;
    const key = personKey.get(record.staff_application_id) ?? `id:${record.staff_application_id}`;
    const list = byPerson.get(key) ?? [];
    list.push(record);
    byPerson.set(key, list);
  }
  const result = new Map<string, MeetingDocRecord[]>();
  for (const app of applications) result.set(app.id, byPerson.get(personKey.get(app.id)!) ?? []);
  return result;
}

export function filterRoster(rows: MeetingRosterRow[], filter: MeetingFilter): MeetingRosterRow[] {
  if (filter === "missing_docs") return rows.filter((r) => !r.docsComplete);
  if (filter === "not_signed_in") return rows.filter((r) => !r.signedInAt);
  return rows;
}

export function rosterCounts(rows: MeetingRosterRow[]) {
  return {
    expected: rows.length,
    signedIn: rows.filter((r) => r.signedInAt).length,
    missingDocs: rows.filter((r) => !r.docsComplete).length,
    ready: rows.filter((r) => r.signedInAt && r.docsComplete).length,
  };
}
