/**
 * "Returning people": who took part in a past season and whether they have
 * registered again for the active one. Pure helpers, so the matching rules are
 * testable without a database.
 */

export type VolunteerKind = "adult" | "teen";

export interface ReturningCamperRow {
  id: string;
  familyId: string | null;
  name: string;
  gradeCompleted: number | null;
  householdName: string;
  guardianName: string;
  guardianEmail: string;
  guardianPhone: string;
  registered: boolean;
}

export interface ReturningVolunteerRow {
  id: string;
  name: string;
  role: string;
  email: string;
  phone: string;
  kind: VolunteerKind;
  registered: boolean;
}

export interface SeasonLike {
  id: string;
  year: number;
  name: string;
  is_active: boolean;
}

/**
 * The active season is the newest `is_active` one. The past season shown is the
 * newest season before it that has participation history.
 */
export function pickSeasons<T extends SeasonLike>(seasons: T[], seasonIdsWithHistory: Iterable<string>) {
  const withHistory = new Set(seasonIdsWithHistory);
  const byYearDesc = [...seasons].sort((a, b) => b.year - a.year);
  const active = byYearDesc.find((season) => season.is_active) ?? null;
  const past = byYearDesc.find(
    (season) => season.id !== active?.id && withHistory.has(season.id) && (!active || season.year < active.year),
  ) ?? null;
  return { active, past };
}

/**
 * Registrations carry no season. A registration belongs to the active season
 * when its session starts in that season's year; one without a session (or a
 * camp with no active season) counts, since nothing ties it to another year.
 */
export function registrationInSeason(sessionStartDate: string | null | undefined, activeYear: number | null): boolean {
  if (activeYear === null || !sessionStartDate) return true;
  return Number(sessionStartDate.slice(0, 4)) === activeYear;
}

type SessionRef = { start_date?: string | null } | null;

export interface CamperWithRegistrations {
  id: string;
  registrations?: Array<{ id?: string; status?: string | null; camp_sessions?: SessionRef | SessionRef[] }> | null;
}

/**
 * How many of a household's campers are registered for the season with this
 * year. Children on file from a past season, with no registration this year,
 * are not counted.
 */
export function countCampersInSeason(
  campers: CamperWithRegistrations[],
  seasonYear: number | null,
  /** Registrations that are not billed: still on a waitlist, for example. */
  unbilledRegistrationIds: ReadonlySet<string> = new Set(),
): number {
  return campers.filter((camper) =>
    (camper.registrations ?? []).some((registration) => {
      if (registration.status === "not_accepted") return false;
      if (registration.id && unbilledRegistrationIds.has(registration.id)) return false;
      const session = Array.isArray(registration.camp_sessions) ? registration.camp_sessions[0] : registration.camp_sessions;
      return registrationInSeason(session?.start_date ?? null, seasonYear);
    }),
  ).length;
}

/** Same child across two camper rows: lower(first), lower(last), birth date. */
export function camperIdentityKey(
  firstName: string | null | undefined,
  lastName: string | null | undefined,
  birthDate: string | null | undefined,
): string | null {
  const first = (firstName ?? "").trim().toLowerCase();
  const last = (lastName ?? "").trim().toLowerCase();
  const birth = (birthDate ?? "").trim().slice(0, 10);
  if (!first || !last || !birth) return null;
  return `${first}|${last}|${birth}`;
}

export function emailKey(email: string | null | undefined): string | null {
  const key = (email ?? "").trim().toLowerCase();
  return key || null;
}

export function volunteerKindFor(participantType: string | null | undefined): VolunteerKind {
  return participantType === "teen_volunteer" ? "teen" : "adult";
}

function csvCell(value: unknown): string {
  const text = value === null || value === undefined ? "" : String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv(rows: unknown[][]): string {
  return rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
}
