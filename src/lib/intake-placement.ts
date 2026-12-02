import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Places registrations that public intake just created: the first open cabin
 * matching the camper's gender and grade with a free bed (in the board's
 * order), else the waitlist for that bucket. Same rule as the database's
 * assign_camper_to_cabin, which cannot be called here because it checks the
 * caller's camp role and public intake runs on the service client with no
 * user.
 *
 * The unique index on cabin_assignments.registration_id stops a double
 * placement. Two families taking the last bed at the same instant can push a
 * cabin one over; the board shows that and the director can move a camper.
 * Placement never fails the registration: whatever is not placed stays
 * visible on the intake screen and can be placed from the board.
 */

type Cabin = { id: string; gender: string; min_grade: number; max_grade: number; capacity: number };

export type PlacementOutcome = { registrationId: string; cabinId: string | null; waitlisted: boolean };

/** Pure choice of cabin, so the rule can be tested without a database. */
export function chooseCabin(
  cabins: Cabin[],
  occupancy: Map<string, number>,
  gender: string | null | undefined,
  grade: number | null | undefined,
): string | null {
  const g = (gender ?? "").trim().toLowerCase();
  if (!g || grade === null || grade === undefined) return null;
  for (const cabin of cabins) {
    if (cabin.gender?.toLowerCase() !== g) continue;
    if (grade < cabin.min_grade || grade > cabin.max_grade) continue;
    if ((occupancy.get(cabin.id) ?? 0) < cabin.capacity) return cabin.id;
  }
  return null;
}

export async function placeNewRegistrations(
  db: SupabaseClient<any>,
  campId: string,
  seasonId: string | null,
  registrationIds: string[],
): Promise<PlacementOutcome[]> {
  if (!registrationIds.length) return [];

  const [
    { data: regs, error: regError },
    { data: cabins, error: cabinError },
    { data: taken, error: takenError },
    { data: queued, error: queuedError },
  ] = await Promise.all([
      db
        .from("registrations")
        .select("id, campers(gender, grade_entering)")
        .eq("camp_id", campId)
        .in("id", registrationIds),
      db
        .from("cabins")
        .select("id, gender, min_grade, max_grade, capacity")
        .eq("camp_id", campId)
        .eq("is_open", true)
        .order("sort_order")
        .order("name"),
      db.from("cabin_assignments").select("cabin_id, registration_id").eq("camp_id", campId).eq("occupant_role", "camper"),
      db.from("waitlist_entries").select("registration_id").eq("camp_id", campId).in("registration_id", registrationIds),
    ]);
  if (regError || cabinError || takenError || queuedError) {
    throw new Error((regError ?? cabinError ?? takenError ?? queuedError)!.message);
  }

  // A retried submit replays the same registrations: leave any already placed
  // or queued alone.
  const handled = new Set<string>([
    ...(taken ?? []).map((row: any) => row.registration_id).filter(Boolean),
    ...(queued ?? []).map((row: any) => row.registration_id).filter(Boolean),
  ]);

  const occupancy = new Map<string, number>();
  for (const row of taken ?? []) occupancy.set(row.cabin_id, (occupancy.get(row.cabin_id) ?? 0) + 1);

  const outcomes: PlacementOutcome[] = [];
  for (const id of registrationIds) {
    if (handled.has(id)) continue;
    const reg = (regs ?? []).find((r: any) => r.id === id) as any;
    const camper = Array.isArray(reg?.campers) ? reg.campers[0] : reg?.campers;
    if (!camper) continue;

    const cabinId = chooseCabin((cabins ?? []) as Cabin[], occupancy, camper.gender, camper.grade_entering);
    if (cabinId) {
      const { error } = await db
        .from("cabin_assignments")
        .insert({ camp_id: campId, cabin_id: cabinId, registration_id: id, occupant_role: "camper" });
      if (error) throw new Error(error.message);
      occupancy.set(cabinId, (occupancy.get(cabinId) ?? 0) + 1);
      outcomes.push({ registrationId: id, cabinId, waitlisted: false });
      continue;
    }

    // waitlist_entries.season_id is required; without an active season the
    // camper simply stays unplaced for the director to handle.
    if (!seasonId) {
      outcomes.push({ registrationId: id, cabinId: null, waitlisted: false });
      continue;
    }
    const { error } = await db.from("waitlist_entries").insert({
      camp_id: campId,
      season_id: seasonId,
      registration_id: id,
      gender: camper.gender,
      grade: camper.grade_entering,
    });
    if (error) throw new Error(error.message);
    outcomes.push({ registrationId: id, cabinId: null, waitlisted: true });
  }
  return outcomes;
}
