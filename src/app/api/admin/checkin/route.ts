import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase-server";
import { CABIN_PLACEMENT_SELECT, placementOf } from "@/lib/cabin-placement";
import { isSetupIncompleteError, resolveCampWithRolesOrRespond, setupIncompleteResponse } from "@/lib/auth";

export const dynamic = "force-dynamic";

/**
 * Gate check-in. Staff-only, tenant-scoped.
 *
 * This route previously used the service-role client with no auth and no camp
 * filter: anyone on the internet could flip any registration's checked_in flag
 * by guessing a UUID. It now runs on the user-scoped client (RLS applies) AND
 * filters explicitly on camp_id.
 */
export async function GET() {
  const resolved = await resolveCampWithRolesOrRespond(["registrar", "staff"]);
  if (resolved.response) return resolved.response;
  const { camp } = resolved;

  try {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase
      .from("registrations")
      .select(
        "id, status, cabin_name, counselor_name, canteen_balance_cents, checked_in, checked_in_at, campers(legal_first_name, legal_last_name, preferred_name, grade_entering), " +
          CABIN_PLACEMENT_SELECT
      )
      .eq("camp_id", camp.campId)
      .order("created_at", { ascending: false });

    if (error) {
      if (isSetupIncompleteError(error)) return setupIncompleteResponse(error);
      throw error;
    }

    const registrations = (data ?? []).map((row: any) => {
      const camper = Array.isArray(row.campers) ? row.campers[0] : row.campers;
      const legalName = [camper?.legal_first_name, camper?.legal_last_name].filter(Boolean).join(" ").trim();
      const placement = placementOf(row);
      return {
        id: row.id,
        name: camper?.preferred_name || legalName || `Registration ${String(row.id).slice(0, 8)}`,
        legalName: legalName || null,
        grade: camper?.grade_entering ?? null,
        status: row.status ?? null,
        cabin: placement.cabinName,
        counselor: placement.counselorName,
        canteenBalanceCents: row.canteen_balance_cents ?? 0,
        checkedIn: Boolean(row.checked_in),
        checkedInAt: row.checked_in_at ?? null,
      };
    });

    return NextResponse.json({
      success: true,
      camp: { campId: camp.campId, campName: camp.campName },
      registrations,
    });
  } catch (err: any) {
    if (isSetupIncompleteError(err)) return setupIncompleteResponse(err);
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const resolved = await resolveCampWithRolesOrRespond(["registrar", "staff"]);
  if (resolved.response) return resolved.response;
  const { camp } = resolved;

  try {
    const { registration_id, checked_in } = await req.json();

    if (!registration_id) {
      return NextResponse.json({ success: false, error: "Missing registration_id" }, { status: 400 });
    }

    const supabase = await createServerSupabaseClient();
    const shouldCheckIn = checked_in ?? true;

    // The function takes its camp from the registration; confirm it is in the
    // active camp, not merely in some camp this account belongs to.
    const { data: inCamp } = await supabase
      .from("registrations")
      .select("id")
      .eq("id", registration_id)
      .eq("camp_id", camp.campId)
      .maybeSingle();
    if (!inCamp) return NextResponse.json({ success: false, error: "Registration not found." }, { status: 404 });

    const { data, error } = await (supabase as any).rpc("set_registration_checkin", {
      p_registration_id: registration_id,
      p_checked_in: Boolean(shouldCheckIn),
    });

    if (error) {
      if (isSetupIncompleteError(error)) return setupIncompleteResponse(error);
      if (error.code === "P0002") return NextResponse.json({ success: false, error: "Registration not found." }, { status: 404 });
      if (error.code === "42501") return NextResponse.json({ success: false, error: "Your role cannot check campers in." }, { status: 403 });
      throw error;
    }

    if (!data) {
      return NextResponse.json(
        { success: false, error: "No such registration in your camp. Nothing was changed." },
        { status: 404 }
      );
    }

    if (data.camp_id !== camp.campId) {
      return NextResponse.json({ success: false, error: "Tenant mismatch." }, { status: 403 });
    }
    return NextResponse.json({ success: true, registration: data });
  } catch (err: any) {
    if (isSetupIncompleteError(err)) return setupIncompleteResponse(err);
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
