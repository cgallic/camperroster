/* eslint-disable @typescript-eslint/no-explicit-any */

import { CURRENT_VOLUNTEER_FILTER, PAST_VOLUNTEER_STATUS } from "./intake";
import {
  camperIdentityKey,
  emailKey,
  pickSeasons,
  registrationInSeason,
  volunteerKindFor,
  type ReturningCamperRow,
  type ReturningVolunteerRow,
  type SeasonLike,
} from "./returning";

/**
 * Loads "returning people" for a camp: who took part in the latest past season
 * and whether they have registered for the active one. Shared by the
 * /admin/returning page and the on-file mail audiences, so "hasn't registered
 * yet" means exactly the same thing on both screens.
 */

type DbRow = Record<string, any>;
type Db = { from: (table: string) => any };

const PAGE = 1000;
const ID_CHUNK = 100;

function unique(values: Array<string | null | undefined>): string[] {
  return [...new Set(values.filter((value): value is string => Boolean(value)))];
}

/** PostgREST caps a response; page through so a big camp is never cut short. */
export async function allRows(query: (from: number, to: number) => PromiseLike<{ data: unknown; error: unknown }>) {
  const rows: DbRow[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await query(from, from + PAGE - 1);
    if (error) throw error;
    const page = (data ?? []) as DbRow[];
    rows.push(...page);
    if (page.length < PAGE) return rows;
  }
}

async function rowsByIds(
  db: Db,
  table: "campers" | "guardians" | "families" | "staff_applications",
  columns: string,
  campId: string,
  column: "id" | "family_id",
  ids: string[],
) {
  const rows: DbRow[] = [];
  for (let i = 0; i < ids.length; i += ID_CHUNK) {
    const { data, error } = await db
      .from(table)
      .select(columns)
      .eq("camp_id", campId)
      .in(column, ids.slice(i, i + ID_CHUNK));
    if (error) throw error;
    rows.push(...((data ?? []) as unknown as DbRow[]));
  }
  return rows;
}

function fullName(first: unknown, last: unknown, fallback: string) {
  return `${first ?? ""} ${last ?? ""}`.trim() || fallback;
}

export interface ReturningPeople {
  active: SeasonLike | null;
  past: SeasonLike | null;
  campers: ReturningCamperRow[];
  volunteers: ReturningVolunteerRow[];
  /** Lower-cased emails on a current (not past_volunteer) volunteer application. */
  registeredVolunteerEmails: Set<string>;
}

export async function loadReturningPeople(db: Db, campId: string): Promise<ReturningPeople> {
  const { data: seasonData, error: seasonError } = await db
    .from("seasons")
    .select("id, year, name, is_active")
    .eq("camp_id", campId);
  if (seasonError) throw seasonError;
  const seasons = (seasonData ?? []) as SeasonLike[];
  const activeSeason = seasons.filter((s) => s.is_active).sort((a, b) => b.year - a.year)[0] ?? null;
  const candidateIds = seasons.filter((s) => s.id !== activeSeason?.id).map((s) => s.id);

  const historyAll = candidateIds.length
    ? await allRows((from, to) =>
        db
          .from("participant_history")
          .select("id, season_id, participant_type, camper_id, staff_application_id, grade_completed")
          .eq("camp_id", campId)
          .in("season_id", candidateIds)
          .order("id")
          .range(from, to),
      )
    : [];

  const { active, past } = pickSeasons(seasons, unique(historyAll.map((row) => row.season_id)));
  const history = past ? historyAll.filter((row) => row.season_id === past.id) : [];
  const camperHistory = history.filter((row) => row.participant_type === "camper" && row.camper_id);
  const volunteerHistory = history.filter((row) => row.participant_type !== "camper" && row.staff_application_id);

  // Who has signed up for the active season so far.
  const [registrations, sessions, currentApplications] = await Promise.all([
    allRows((from, to) =>
      db.from("registrations").select("id, camper_id, session_id").eq("camp_id", campId).order("id").range(from, to),
    ),
    allRows((from, to) =>
      db.from("camp_sessions").select("id, start_date").eq("camp_id", campId).order("id").range(from, to),
    ),
    allRows((from, to) =>
      db
        .from("staff_applications")
        .select("id, email")
        .eq("camp_id", campId)
        .or(CURRENT_VOLUNTEER_FILTER)
        .order("id")
        .range(from, to),
    ),
  ]);

  const sessionStart = new Map(sessions.map((row) => [String(row.id), row.start_date as string | null]));
  const activeYear = active?.year ?? null;
  const registeredCamperIds = new Set(
    registrations
      .filter((row) => registrationInSeason(row.session_id ? sessionStart.get(String(row.session_id)) : null, activeYear))
      .map((row) => String(row.camper_id)),
  );
  const registeredEmails = new Set(unique(currentApplications.map((row) => emailKey(row.email))));

  const pastCamperIds = unique(camperHistory.map((row) => row.camper_id));
  const [pastCampers, registeredCampers, pastApplications] = await Promise.all([
    rowsByIds(db, "campers", "id, legal_first_name, legal_last_name, preferred_name, birth_date, family_id, guardian_id", campId, "id", pastCamperIds),
    rowsByIds(db, "campers", "id, legal_first_name, legal_last_name, birth_date", campId, "id", [...registeredCamperIds]),
    rowsByIds(db, "staff_applications", "id, first_name, last_name, email, phone, role_applied", campId, "id", unique(volunteerHistory.map((row) => row.staff_application_id))),
  ]);

  const familyIds = unique(pastCampers.map((row) => row.family_id));
  const [families, familyGuardians, directGuardians] = await Promise.all([
    rowsByIds(db, "families", "id, household_name", campId, "id", familyIds),
    rowsByIds(db, "guardians", "id, family_id, first_name, last_name, email, phone, created_at", campId, "family_id", familyIds),
    rowsByIds(db, "guardians", "id, family_id, first_name, last_name, email, phone, created_at", campId, "id", unique(pastCampers.map((row) => row.guardian_id))),
  ]);

  const registeredIdentities = new Set(
    unique(registeredCampers.map((row) => camperIdentityKey(row.legal_first_name, row.legal_last_name, row.birth_date))),
  );
  const familyById = new Map(families.map((row) => [String(row.id), row]));
  const guardianById = new Map([...familyGuardians, ...directGuardians].map((row) => [String(row.id), row]));
  const firstGuardianByFamily = new Map<string, DbRow>();
  for (const guardian of [...familyGuardians].sort((a, b) => String(a.created_at ?? "").localeCompare(String(b.created_at ?? "")))) {
    if (!firstGuardianByFamily.has(String(guardian.family_id))) firstGuardianByFamily.set(String(guardian.family_id), guardian);
  }
  const camperById = new Map(pastCampers.map((row) => [String(row.id), row]));

  const campers: ReturningCamperRow[] = camperHistory
    .map((entry) => {
      const camper = camperById.get(String(entry.camper_id));
      if (!camper) return null;
      const guardian = guardianById.get(String(camper.guardian_id)) ?? firstGuardianByFamily.get(String(camper.family_id));
      const identity = camperIdentityKey(camper.legal_first_name, camper.legal_last_name, camper.birth_date);
      return {
        id: String(camper.id),
        familyId: camper.family_id ? String(camper.family_id) : null,
        name: fullName(camper.preferred_name || camper.legal_first_name, camper.legal_last_name, "Camper name unavailable"),
        gradeCompleted: typeof entry.grade_completed === "number" ? entry.grade_completed : null,
        householdName: String(familyById.get(String(camper.family_id))?.household_name ?? ""),
        guardianName: guardian ? fullName(guardian.first_name, guardian.last_name, "") : "",
        guardianEmail: String(guardian?.email ?? ""),
        guardianPhone: String(guardian?.phone ?? ""),
        registered: registeredCamperIds.has(String(camper.id)) || (identity !== null && registeredIdentities.has(identity)),
      };
    })
    .filter((row): row is ReturningCamperRow => row !== null)
    .sort((a, b) => a.householdName.localeCompare(b.householdName) || a.name.localeCompare(b.name));

  const applicationById = new Map(pastApplications.map((row) => [String(row.id), row]));
  const volunteers: ReturningVolunteerRow[] = volunteerHistory
    .map((entry) => {
      const application = applicationById.get(String(entry.staff_application_id));
      if (!application) return null;
      const email = emailKey(application.email);
      return {
        id: String(application.id),
        name: fullName(application.first_name, application.last_name, "Volunteer name unavailable"),
        role: String(application.role_applied ?? ""),
        email: String(application.email ?? ""),
        phone: String(application.phone ?? ""),
        kind: volunteerKindFor(entry.participant_type),
        registered: email !== null && registeredEmails.has(email),
      };
    })
    .filter((row): row is ReturningVolunteerRow => row !== null)
    .sort((a, b) => a.name.localeCompare(b.name));

  return { active, past, campers, volunteers, registeredVolunteerEmails: registeredEmails };
}

/**
 * Volunteers imported "on file" (status past_volunteer), shaped like the
 * returning rows so the mail audience can merge them with the history-based
 * list. `registered` uses the same rule as /admin/returning: a current
 * application under the same email.
 */
export async function loadPastVolunteerApplications(
  db: Db,
  campId: string,
  registeredEmails: Set<string>,
): Promise<ReturningVolunteerRow[]> {
  const rows = await allRows((from, to) =>
    db
      .from("staff_applications")
      .select("id, first_name, last_name, email, phone, role_applied")
      .eq("camp_id", campId)
      .eq("status", PAST_VOLUNTEER_STATUS)
      .order("id")
      .range(from, to),
  );
  return rows.map((row) => {
    const email = emailKey(row.email);
    return {
      id: String(row.id),
      name: fullName(row.first_name, row.last_name, "Volunteer name unavailable"),
      role: String(row.role_applied ?? ""),
      email: String(row.email ?? ""),
      phone: String(row.phone ?? ""),
      kind: "adult" as const,
      registered: email !== null && registeredEmails.has(email),
    };
  });
}

/** Every guardian on file for the camp, with the household they belong to. */
export async function loadGuardiansOnFile(db: Db, campId: string) {
  const rows = await allRows((from, to) =>
    db
      .from("guardians")
      .select("id, family_id, first_name, last_name, email, families(household_name)")
      .eq("camp_id", campId)
      .order("id")
      .range(from, to),
  );
  return rows.map((row) => ({
    familyId: row.family_id ? String(row.family_id) : null,
    name: fullName(row.first_name, row.last_name, ""),
    email: String(row.email ?? ""),
    householdName: String(row.families?.household_name ?? ""),
  }));
}
