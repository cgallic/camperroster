/* eslint-disable @typescript-eslint/no-explicit-any */

import { createClient } from "@/lib/supabase/server";
import { CURRENT_VOLUNTEER_FILTER } from "@/lib/intake";
import type { CabinRow, Occupant, VolunteerOption, WaitlistRow } from "./types";

const ASSIGNMENT_SELECT =
  "id, cabin_id, occupant_role, registration_id, staff_application_id, " +
  "registrations(id, campers(legal_first_name, legal_last_name, grade_entering)), " +
  "staff_applications(first_name, last_name)";

const WAITLIST_SELECT =
  "id, position, status, gender, grade, created_at, registration_id, " +
  "registrations(id, campers(legal_first_name, legal_last_name, grade_entering))";

function personName(row: any): string {
  const camper = row?.registrations?.campers;
  if (camper) return [camper.legal_first_name, camper.legal_last_name].filter(Boolean).join(" ") || "Unnamed camper";
  const staff = row?.staff_applications;
  if (staff) return [staff.first_name, staff.last_name].filter(Boolean).join(" ") || "Unnamed volunteer";
  return "Unnamed occupant";
}

/** Cabins with their live occupancy and the people seated in them. */
export async function loadCabinBoard(campId: string): Promise<CabinRow[]> {
  const supabase = await createClient();

  const [{ data: occupancy }, { data: assignments }] = await Promise.all([
    supabase.from("cabin_occupancy").select("*").eq("camp_id", campId),
    supabase.from("cabin_assignments").select(ASSIGNMENT_SELECT).eq("camp_id", campId),
  ]);

  // A lead set when the cabin was created may not be seated in it, so their
  // name is looked up directly rather than taken from the occupants.
  const leadIds = [...new Set(((occupancy ?? []) as any[]).map((c) => c.lead_counselor_id).filter(Boolean))];
  const { data: leads } = leadIds.length
    ? await supabase.from("staff_applications").select("id, first_name, last_name").eq("camp_id", campId).in("id", leadIds)
    : { data: [] };
  const leadName = new Map<string, string>(
    ((leads ?? []) as any[]).map((s) => [s.id, [s.first_name, s.last_name].filter(Boolean).join(" ") || "Unnamed volunteer"]),
  );

  const byCabin = new Map<string, Occupant[]>();
  for (const row of (assignments ?? []) as any[]) {
    const list = byCabin.get(row.cabin_id) ?? [];
    list.push({
      assignmentId: row.id,
      registrationId: row.registration_id ?? null,
      staffApplicationId: row.staff_application_id ?? null,
      name: personName(row),
      grade: row?.registrations?.campers?.grade_entering ?? null,
      role: (row.occupant_role ?? "camper") as Occupant["role"],
    });
    byCabin.set(row.cabin_id, list);
  }

  return ((occupancy ?? []) as any[])
    .map<CabinRow>((c) => ({
      cabinId: c.cabin_id,
      name: c.name ?? "Unnamed cabin",
      gender: c.gender ?? null,
      minGrade: c.min_grade ?? null,
      maxGrade: c.max_grade ?? null,
      capacity: c.capacity ?? 12,
      isOpen: c.is_open ?? true,
      campersAssigned: c.campers_assigned ?? 0,
      spotsRemaining: c.spots_remaining ?? 0,
      leadCounselorId: c.lead_counselor_id ?? null,
      leadCounselorName: c.lead_counselor_id ? (leadName.get(c.lead_counselor_id) ?? "Unnamed volunteer") : null,
      occupants: (byCabin.get(c.cabin_id) ?? []).sort((a, b) => a.name.localeCompare(b.name)),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** Current (this season, not past_volunteer) volunteers who can be seated in a cabin. */
export async function loadSeatableVolunteers(campId: string): Promise<VolunteerOption[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("staff_applications")
    .select("id, first_name, last_name, role_applied")
    .eq("camp_id", campId)
    .or(CURRENT_VOLUNTEER_FILTER)
    .order("last_name", { ascending: true });

  return ((data ?? []) as any[]).map<VolunteerOption>((s) => ({
    id: s.id,
    name: [s.first_name, s.last_name].filter(Boolean).join(" ") || "Unnamed volunteer",
    roleApplied: s.role_applied ?? null,
  }));
}

/** The waiting queue in the order spots should be offered. */
export async function loadWaitlist(campId: string, onlyWaiting = true): Promise<WaitlistRow[]> {
  const supabase = await createClient();

  let query = supabase.from("waitlist_entries").select(WAITLIST_SELECT).eq("camp_id", campId).order("position", { ascending: true });
  if (onlyWaiting) query = query.in("status", ["waiting", "offered"]);

  const { data } = await query;

  return ((data ?? []) as any[]).map<WaitlistRow>((row) => ({
    id: row.id,
    position: Number(row.position),
    status: row.status ?? "waiting",
    gender: row.gender ?? null,
    grade: row.grade ?? null,
    name: personName(row),
    registrationId: row.registration_id ?? null,
    createdAt: row.created_at,
  }));
}
