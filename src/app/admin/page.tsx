/* eslint-disable @typescript-eslint/no-explicit-any */

import { redirect } from "next/navigation";
import { getMembership, requireArea, rolesForArea } from "@/lib/auth";
import { CURRENT_VOLUNTEER_FILTER } from "@/lib/intake";
import { homeForRole } from "@/lib/staff-navigation";
import { createClient } from "@/lib/supabase/server";
import StaffHeader from "@/components/StaffHeader";
import AdminDashboardClient from "./AdminDashboardClient";
import {
  buildTriageItems,
  campersDisplayCount,
  volsDisplayCount,
  HEALTH_SELECT,
  REFERENCE_SELECT,
} from "./triage";

export default async function AdminDashboardPage() {
  // Sign-in lands everyone here; send nurses, counselors and staff to their own
  // workspace instead of a "no access" page.
  const membership = await getMembership();
  if (membership && !rolesForArea("admin").includes(membership.role)) redirect(homeForRole(membership.role));
  const { campId } = await requireArea("admin", "/admin");

  const supabase = await createClient();

  const [{ count: regCount }, { count: volCount }, { data: healthData }, { data: refData }, { data: cabinRows }] = await Promise.all([
    supabase.from("registrations").select("*", { count: "exact", head: true }).eq("camp_id", campId),
    supabase.from("staff_applications").select("*", { count: "exact", head: true }).eq("camp_id", campId).or(CURRENT_VOLUNTEER_FILTER),
    supabase.from("health_profiles").select(HEALTH_SELECT).eq("camp_id", campId).eq("has_allergies", true).is("immunization_reviewed_at", null),
    supabase.from("staff_references").select(REFERENCE_SELECT).eq("camp_id", campId).not("director_reviewed", "is", true).limit(25),
    // Capacity is what the camp actually has: the sum of its cabin beds.
    supabase.from("cabins").select("capacity").eq("camp_id", campId),
  ]);
  const camperCapacity = ((cabinRows ?? []) as { capacity: number | null }[]).reduce((n, c) => n + (c.capacity ?? 0), 0);

  return (
    <>
      <StaffHeader />
      <AdminDashboardClient
        campId={campId}
        initialCampersCount={campersDisplayCount(regCount)}
        camperCapacity={camperCapacity > 0 ? camperCapacity : null}
        initialVolsCount={volsDisplayCount(volCount)}
        initialTriageItems={buildTriageItems(healthData as any[] | null, refData as any[] | null)}
      />
    </>
  );
}
