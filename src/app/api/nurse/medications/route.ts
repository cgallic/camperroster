import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase-server";
import { isSetupIncompleteError, resolveCampWithRolesOrRespond, setupIncompleteResponse } from "@/lib/auth";
import { buildDoseSchedule, doseLabel, validateMedicationOrder, type MedicationOrderInput } from "@/lib/medication-schedule";

export const dynamic = "force-dynamic";

/**
 * Medication orders behind the eMAR. A nurse (or director) adds an order for a
 * camper registered at the active camp; the doses it calls for are written to
 * emar_logs, which is what /nurse/emar administers. Editing or stopping an
 * order replaces only the doses still to come and not yet given — a dose that
 * was given, or was due and missed, stays exactly as recorded.
 *
 * Everything runs on the request-scoped client, so the camper_medications and
 * emar_logs policies (has_camp_role 'nurse', directors included) still apply on
 * top of the camp checks made here.
 */

type Db = Awaited<ReturnType<typeof createServerSupabaseClient>>;

const ORDER_SELECT =
  "id, camper_id, registration_id, session_id, medication_name, dosage, route, schedule_times, timezone, start_date, end_date, source, prescriber, notes, status, stopped_at, stopped_by, created_by, created_at";

function camperName(camper: { legal_first_name?: string | null; legal_last_name?: string | null; preferred_name?: string | null } | null, id: string) {
  const legal = [camper?.legal_first_name, camper?.legal_last_name].filter(Boolean).join(" ").trim();
  const preferred = camper?.preferred_name ? [camper.preferred_name, camper?.legal_last_name].filter(Boolean).join(" ") : "";
  return preferred || legal || `Camper ${id.slice(0, 8)}`;
}

function one<T>(value: T | T[] | null | undefined): T | null {
  return Array.isArray(value) ? value[0] ?? null : value ?? null;
}

function fail(err: any) {
  if (isSetupIncompleteError(err)) return setupIncompleteResponse(err);
  return NextResponse.json({ success: false, error: err?.message ?? "Unexpected error" }, { status: 500 });
}

async function actorOf(supabase: Db): Promise<string | null> {
  const { data } = await supabase.auth.getUser();
  return data?.user?.email || data?.user?.id || null;
}

/** Writes the order's pending doses. The unique (medication_id, scheduled_time) index makes a retry harmless. */
async function writeDoses(
  supabase: Db,
  order: { id: string; camper_id: string; session_id: string },
  input: Pick<MedicationOrderInput, "medicationName" | "dosage" | "route" | "notes" | "startDate" | "endDate" | "times" | "timezone">,
  after?: Date,
) {
  const schedule = buildDoseSchedule(input, { after });
  if (schedule.length === 0) return 0;
  const rows = schedule.map((scheduledTime) => ({
    camper_id: order.camper_id,
    session_id: order.session_id,
    medication_id: order.id,
    medication_name: input.medicationName,
    dosage: doseLabel(input.dosage, input.route),
    scheduled_time: scheduledTime,
    administered_at: null,
    // Not given yet. The column is NOT NULL; the administer route fills it in.
    administered_by: "",
    notes: input.notes,
  }));
  const { error } = await supabase
    .from("emar_logs")
    .upsert(rows, { onConflict: "medication_id,scheduled_time", ignoreDuplicates: true });
  if (error) throw error;
  return rows.length;
}

/** Removes doses for this order that are still to come and were never given. */
async function clearUpcomingDoses(supabase: Db, medicationId: string, from: Date) {
  const { data, error } = await supabase
    .from("emar_logs")
    .select("id, scheduled_time")
    .eq("medication_id", medicationId)
    .is("administered_at", null);
  if (error) throw error;
  // scheduled_time is text in production, so compare as instants here rather than in SQL.
  const ids = (data ?? []).filter((row) => Date.parse(row.scheduled_time) > from.getTime()).map((row) => row.id);
  if (ids.length === 0) return 0;
  const { error: deleteError } = await supabase.from("emar_logs").delete().in("id", ids).is("administered_at", null);
  if (deleteError) throw deleteError;
  return ids.length;
}

/** The camper's registration at this camp, preferring the latest session. */
async function registrationFor(supabase: Db, campId: string, camperId: string) {
  const { data, error } = await supabase
    .from("registrations")
    .select("id, session_id, status, camp_sessions(start_date)")
    .eq("camp_id", campId)
    .eq("camper_id", camperId)
    .not("session_id", "is", null);
  if (error) throw error;
  const live = (data ?? []).filter((r: any) => r.status !== "cancelled");
  live.sort((a: any, b: any) => String(one(b.camp_sessions)?.start_date ?? "").localeCompare(String(one(a.camp_sessions)?.start_date ?? "")));
  return (live[0] as { id: string; session_id: string } | undefined) ?? null;
}

export async function GET() {
  const resolved = await resolveCampWithRolesOrRespond(["nurse"]);
  if (resolved.response) return resolved.response;
  const { camp } = resolved;

  try {
    const supabase = await createServerSupabaseClient();
    const [{ data: registrations, error: regError }, { data: orders, error: orderError }] = await Promise.all([
      supabase
        .from("registrations")
        .select("id, camper_id, session_id, status, campers(legal_first_name, legal_last_name, preferred_name, grade_entering), camp_sessions(name, start_date, end_date)")
        .eq("camp_id", camp.campId)
        .not("session_id", "is", null),
      supabase.from("camper_medications").select(ORDER_SELECT).eq("camp_id", camp.campId).order("created_at", { ascending: false }),
    ]);
    if (regError) throw regError;
    if (orderError) throw orderError;

    const roster = (registrations ?? [])
      .filter((r: any) => r.status !== "cancelled")
      .map((r: any) => {
        const camper = one(r.campers);
        const session = one(r.camp_sessions);
        return {
          registrationId: r.id as string,
          camperId: r.camper_id as string,
          camperName: camperName(camper, r.camper_id),
          grade: camper?.grade_entering ?? null,
          sessionName: session?.name ?? null,
          sessionStart: session?.start_date ?? null,
          sessionEnd: session?.end_date ?? null,
        };
      })
      .sort((a, b) => a.camperName.localeCompare(b.camperName));

    const nameById = new Map(roster.map((r) => [r.camperId, r.camperName]));
    const medications = (orders ?? []).map((o: any) => ({
      id: o.id,
      camperId: o.camper_id,
      camperName: nameById.get(o.camper_id) ?? `Camper ${String(o.camper_id).slice(0, 8)}`,
      medicationName: o.medication_name,
      dosage: o.dosage,
      route: o.route,
      times: o.schedule_times ?? [],
      timezone: o.timezone,
      startDate: o.start_date,
      endDate: o.end_date,
      source: o.source,
      prescriber: o.prescriber,
      notes: o.notes,
      status: o.status,
      stoppedAt: o.stopped_at,
      stoppedBy: o.stopped_by,
      createdBy: o.created_by,
    }));

    return NextResponse.json({ success: true, roster, medications });
  } catch (err: any) {
    return fail(err);
  }
}

export async function POST(req: Request) {
  const resolved = await resolveCampWithRolesOrRespond(["nurse"]);
  if (resolved.response) return resolved.response;
  const { camp } = resolved;

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ success: false, error: "Malformed request." }, { status: 400 });
  }
  const checked = validateMedicationOrder(body);
  if (!checked.ok) return NextResponse.json({ success: false, error: checked.error }, { status: 400 });
  const input = checked.value;

  try {
    const supabase = await createServerSupabaseClient();
    const actor = await actorOf(supabase);
    if (!actor) return NextResponse.json({ success: false, error: "Unable to identify you." }, { status: 401 });

    // The camper must be registered at the camp being acted for, not merely exist.
    const registration = await registrationFor(supabase, camp.campId, input.camperId);
    if (!registration) {
      return NextResponse.json({ success: false, error: "That camper has no registration at this camp." }, { status: 404 });
    }

    const { data: order, error } = await supabase
      .from("camper_medications")
      .insert({
        camp_id: camp.campId,
        camper_id: input.camperId,
        registration_id: registration.id,
        session_id: registration.session_id,
        medication_name: input.medicationName,
        dosage: input.dosage,
        route: input.route,
        schedule_times: input.times,
        timezone: input.timezone,
        start_date: input.startDate,
        end_date: input.endDate,
        source: input.source,
        prescriber: input.prescriber,
        notes: input.notes,
        created_by: actor,
      })
      .select("id, camper_id, session_id")
      .single();
    if (error || !order) throw error ?? new Error("The medication was not saved.");

    let doses: number;
    try {
      doses = await writeDoses(supabase, order, input);
    } catch (doseError) {
      // An order with no doses would look scheduled and never appear on the eMAR.
      await supabase.from("camper_medications").delete().eq("id", order.id);
      throw doseError;
    }
    return NextResponse.json({ success: true, medicationId: order.id, dosesScheduled: doses });
  } catch (err: any) {
    return fail(err);
  }
}

/**
 * { id, action: "stop" } stops an order: upcoming doses that were never given
 * are removed. { id, action: "update", ...order } replaces the order's details
 * and regenerates its upcoming doses from now on.
 */
export async function PATCH(req: Request) {
  const resolved = await resolveCampWithRolesOrRespond(["nurse"]);
  if (resolved.response) return resolved.response;
  const { camp } = resolved;

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ success: false, error: "Malformed request." }, { status: 400 });
  }
  const id = typeof body.id === "string" ? body.id : "";
  const action = body.action === "stop" ? "stop" : body.action === "update" ? "update" : null;
  if (!id || !action) return NextResponse.json({ success: false, error: "Missing medication or action." }, { status: 400 });

  try {
    const supabase = await createServerSupabaseClient();
    const actor = await actorOf(supabase);
    if (!actor) return NextResponse.json({ success: false, error: "Unable to identify you." }, { status: 401 });

    const { data: existing, error: readError } = await supabase
      .from("camper_medications")
      .select(ORDER_SELECT)
      .eq("id", id)
      .eq("camp_id", camp.campId)
      .maybeSingle();
    if (readError) throw readError;
    if (!existing) return NextResponse.json({ success: false, error: "Medication not found in your camp." }, { status: 404 });
    if (existing.status === "stopped") {
      return NextResponse.json({ success: false, error: "This medication was already stopped." }, { status: 409 });
    }

    const now = new Date();

    if (action === "stop") {
      const { error } = await supabase
        .from("camper_medications")
        .update({ status: "stopped", stopped_at: now.toISOString(), stopped_by: actor, updated_at: now.toISOString() })
        .eq("id", existing.id)
        .eq("camp_id", camp.campId);
      if (error) throw error;
      const removed = await clearUpcomingDoses(supabase, existing.id, now);
      return NextResponse.json({ success: true, dosesRemoved: removed });
    }

    // The camper is fixed once ordered; a different camper is a different order.
    const checked = validateMedicationOrder({ ...body, camperId: existing.camper_id });
    if (!checked.ok) return NextResponse.json({ success: false, error: checked.error }, { status: 400 });
    const input = checked.value;

    const { error } = await supabase
      .from("camper_medications")
      .update({
        medication_name: input.medicationName,
        dosage: input.dosage,
        route: input.route,
        schedule_times: input.times,
        timezone: input.timezone,
        start_date: input.startDate,
        end_date: input.endDate,
        source: input.source,
        prescriber: input.prescriber,
        notes: input.notes,
        updated_at: now.toISOString(),
      })
      .eq("id", existing.id)
      .eq("camp_id", camp.campId);
    if (error) throw error;

    const removed = await clearUpcomingDoses(supabase, existing.id, now);
    const scheduled = await writeDoses(supabase, existing, input, now);
    return NextResponse.json({ success: true, dosesRemoved: removed, dosesScheduled: scheduled });
  } catch (err: any) {
    return fail(err);
  }
}
