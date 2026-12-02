import { NextResponse } from "next/server";
import { z } from "zod";
import { PAST_VOLUNTEER_STATUS } from "@/lib/intake";
import { requireCabinAdmin, badRequest, fromZod } from "../_guard";

const AssignSchema = z.object({
  cabinId: z.string().uuid(),
  staffApplicationId: z.string().uuid(),
  role: z.enum(["teen_counselor", "adult_sleep_in"]),
  /** Also make them the cabin's lead counselor (cabins.lead_counselor_id). */
  lead: z.boolean().optional(),
});

const RemoveSchema = z.object({
  cabinId: z.string().uuid(),
  staffApplicationId: z.string().uuid(),
});

/**
 * Seats a current volunteer in a cabin through assign_staff_to_cabin, which
 * checks the caller's role and moves them out of any other cabin. Staff do not
 * count against the camper cap.
 */
export async function POST(req: Request) {
  const guard = await requireCabinAdmin();
  if (!guard.ok) return guard.response;

  const parsed = AssignSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fromZod(parsed.error);
  const { cabinId, staffApplicationId, role, lead } = parsed.data;
  const campId = guard.membership.campId;

  const [{ data: cabin }, { data: staff }] = await Promise.all([
    guard.supabase.from("cabins").select("id, name").eq("id", cabinId).eq("camp_id", campId).maybeSingle(),
    guard.supabase
      .from("staff_applications")
      .select("id, first_name, last_name, status")
      .eq("id", staffApplicationId)
      .eq("camp_id", campId)
      .maybeSingle(),
  ]);
  if (!cabin) return badRequest("That cabin is not in this camp.");
  if (!staff) return badRequest("That volunteer is not in this camp.");
  if (staff.status === PAST_VOLUNTEER_STATUS) {
    return badRequest("Past volunteers must apply for this season before they can be seated.");
  }

  const { error } = await guard.supabase.rpc("assign_staff_to_cabin", {
    p_staff_application_id: staffApplicationId,
    p_cabin_id: cabinId,
    p_occupant_role: role,
  });
  if (error) {
    return NextResponse.json({ error: error.message }, { status: error.code === "42501" ? 403 : 400 });
  }

  // The RPC moved them out of any other cabin; they cannot stay its lead.
  const { error: clearError } = await guard.supabase
    .from("cabins")
    .update({ lead_counselor_id: null })
    .eq("camp_id", campId)
    .eq("lead_counselor_id", staffApplicationId)
    .neq("id", cabinId);
  if (clearError) return NextResponse.json({ error: clearError.message }, { status: 400 });

  if (lead) {
    const { error: leadError } = await guard.supabase
      .from("cabins")
      .update({ lead_counselor_id: staffApplicationId })
      .eq("id", cabinId)
      .eq("camp_id", campId);
    if (leadError) return NextResponse.json({ error: leadError.message }, { status: 400 });
  }

  const name = [staff.first_name, staff.last_name].filter(Boolean).join(" ") || "Volunteer";
  return NextResponse.json({ assigned: true, cabinId, staffApplicationId, role, lead: Boolean(lead), name, cabinName: cabin.name });
}

/** Takes a volunteer out of a cabin, and off its lead counselor slot. */
export async function DELETE(req: Request) {
  const guard = await requireCabinAdmin();
  if (!guard.ok) return guard.response;

  const parsed = RemoveSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fromZod(parsed.error);
  const { cabinId, staffApplicationId } = parsed.data;
  const campId = guard.membership.campId;

  const { data: removed, error } = await guard.supabase
    .from("cabin_assignments")
    .delete()
    .eq("camp_id", campId)
    .eq("cabin_id", cabinId)
    .eq("staff_application_id", staffApplicationId)
    .select("id");
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  const { data: unled, error: leadError } = await guard.supabase
    .from("cabins")
    .update({ lead_counselor_id: null })
    .eq("id", cabinId)
    .eq("camp_id", campId)
    .eq("lead_counselor_id", staffApplicationId)
    .select("id");
  if (leadError) return NextResponse.json({ error: leadError.message }, { status: 400 });

  if (!removed?.length && !unled?.length) return badRequest("That volunteer is not assigned to this cabin.");
  return NextResponse.json({ removed: true, cabinId, staffApplicationId });
}
