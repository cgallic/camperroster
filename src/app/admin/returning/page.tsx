import StaffHeader from "@/components/StaffHeader";
import { PageHeader, PageShell, StatCard, StatStrip } from "@/components/ui";
import { requireArea } from "@/lib/auth";
import { CURRENT_VOLUNTEER_FILTER } from "@/lib/intake";
import {
  camperIdentityKey,
  emailKey,
  pickSeasons,
  registrationInSeason,
  volunteerKindFor,
  type ReturningCamperRow,
  type ReturningVolunteerRow,
  type SeasonLike,
} from "@/lib/returning";
import { createClient } from "@/lib/supabase/server";
import ReturningClient from "./ReturningClient";

export const dynamic = "force-dynamic";

type DbRow = Record<string, any>;
type Supabase = Awaited<ReturnType<typeof createClient>>;

const PAGE = 1000;
const ID_CHUNK = 100;

function unique(values: Array<string | null | undefined>): string[] {
  return [...new Set(values.filter((value): value is string => Boolean(value)))];
}

/** PostgREST caps a response; page through so a big camp is never cut short. */
async function allRows(query: (from: number, to: number) => PromiseLike<{ data: unknown; error: unknown }>) {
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
  supabase: Supabase,
  table: "campers" | "guardians" | "families" | "staff_applications",
  columns: string,
  campId: string,
  column: "id" | "family_id",
  ids: string[],
) {
  const rows: DbRow[] = [];
  for (let i = 0; i < ids.length; i += ID_CHUNK) {
    const { data, error } = await supabase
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

export default async function ReturningPeoplePage() {
  const membership = await requireArea("admin", "/admin/returning");
  const supabase = await createClient();
  const campId = membership.campId;

  const { data: seasonData, error: seasonError } = await supabase
    .from("seasons")
    .select("id, year, name, is_active")
    .eq("camp_id", campId);
  if (seasonError) throw seasonError;
  const seasons = (seasonData ?? []) as SeasonLike[];
  const activeSeason = seasons.filter((s) => s.is_active).sort((a, b) => b.year - a.year)[0] ?? null;
  const candidateIds = seasons.filter((s) => s.id !== activeSeason?.id).map((s) => s.id);

  const historyAll = candidateIds.length
    ? await allRows((from, to) =>
        supabase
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
      supabase.from("registrations").select("id, camper_id, session_id").eq("camp_id", campId).order("id").range(from, to),
    ),
    allRows((from, to) =>
      supabase.from("camp_sessions").select("id, start_date").eq("camp_id", campId).order("id").range(from, to),
    ),
    allRows((from, to) =>
      supabase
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
    rowsByIds(supabase, "campers", "id, legal_first_name, legal_last_name, preferred_name, birth_date, family_id, guardian_id", campId, "id", pastCamperIds),
    rowsByIds(supabase, "campers", "id, legal_first_name, legal_last_name, birth_date", campId, "id", [...registeredCamperIds]),
    rowsByIds(supabase, "staff_applications", "id, first_name, last_name, email, phone, role_applied", campId, "id", unique(volunteerHistory.map((row) => row.staff_application_id))),
  ]);

  const familyIds = unique(pastCampers.map((row) => row.family_id));
  const [families, familyGuardians, directGuardians] = await Promise.all([
    rowsByIds(supabase, "families", "id, household_name", campId, "id", familyIds),
    rowsByIds(supabase, "guardians", "id, family_id, first_name, last_name, email, phone, created_at", campId, "family_id", familyIds),
    rowsByIds(supabase, "guardians", "id, family_id, first_name, last_name, email, phone, created_at", campId, "id", unique(pastCampers.map((row) => row.guardian_id))),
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

  const camperRows: ReturningCamperRow[] = camperHistory
    .map((entry) => {
      const camper = camperById.get(String(entry.camper_id));
      if (!camper) return null;
      const guardian = guardianById.get(String(camper.guardian_id)) ?? firstGuardianByFamily.get(String(camper.family_id));
      const identity = camperIdentityKey(camper.legal_first_name, camper.legal_last_name, camper.birth_date);
      return {
        id: String(camper.id),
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
  const volunteerRows: ReturningVolunteerRow[] = volunteerHistory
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

  const pastLabel = past ? String(past.year) : "Last season";
  const activeLabel = active ? String(active.year) : "this season";
  const familyCount = new Set(unique(camperRows.map((row) => camperById.get(row.id)?.family_id))).size;
  const registeredCamperCount = camperRows.filter((row) => row.registered).length;
  const registeredVolunteers = volunteerRows.filter((row) => row.registered).length;

  return (
    <>
      <StaffHeader />
      <PageShell>
        <PageHeader
          eyebrow="Director & registrar"
          title="Returning People"
          description={
            past
              ? `${pastLabel} on file: ${camperRows.length} campers in ${familyCount} families, ${volunteerRows.length} volunteers. Registered for ${activeLabel} so far: ${registeredCamperCount} campers, ${registeredVolunteers} volunteers.`
              : "No past season with participation history yet. Import a prior year's roster to see who might come back."
          }
        />
        <StatStrip>
          <StatCard label={`${pastLabel} campers`} value={camperRows.length} tone="neutral" hint={`In ${familyCount} families.`} />
          <StatCard
            label={`Campers registered for ${activeLabel}`}
            value={registeredCamperCount}
            of={camperRows.length}
            tone={registeredCamperCount ? "complete" : "neutral"}
            progress={camperRows.length ? (registeredCamperCount / camperRows.length) * 100 : undefined}
          />
          <StatCard label={`${pastLabel} volunteers`} value={volunteerRows.length} tone="neutral" hint="Teen and adult." />
          <StatCard
            label={`Volunteers applied for ${activeLabel}`}
            value={registeredVolunteers}
            of={volunteerRows.length}
            tone={registeredVolunteers ? "complete" : "neutral"}
            progress={volunteerRows.length ? (registeredVolunteers / volunteerRows.length) * 100 : undefined}
          />
        </StatStrip>
        <ReturningClient campers={camperRows} volunteers={volunteerRows} pastLabel={pastLabel} activeLabel={activeLabel} />
      </PageShell>
    </>
  );
}
