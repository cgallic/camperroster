import { NextResponse } from "next/server";
import { isSetupIncompleteError, resolveCampWithRolesOrRespond, setupIncompleteResponse } from "@/lib/auth";
import { isUuid } from "@/lib/name-search";
import { camperKey, validateHouseholds, type ImportHousehold } from "@/lib/roster-import";
import { createServerSupabaseClient } from "@/lib/supabase-server";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "private, no-store" };

/** Recent imports for the camp, newest first, for the "Past imports" list and undo. */
export async function GET() {
  const resolved = await resolveCampWithRolesOrRespond(["registrar"]);
  if (resolved.response) return resolved.response;
  const supabase = (await createServerSupabaseClient()) as any;
  const { data, error } = await supabase
    .from("roster_imports")
    .select("id,file_name,season_year,created_at,totals,undone_at")
    .eq("camp_id", resolved.camp.campId)
    .order("created_at", { ascending: false })
    .limit(10);
  if (error) {
    if (isSetupIncompleteError(error)) return setupIncompleteResponse(error);
    return NextResponse.json({ imports: [] }, { headers: NO_STORE });
  }
  return NextResponse.json({ imports: data ?? [] }, { headers: NO_STORE });
}

/**
 * Step 2 and 3 of the roster import.
 *   mode "preview": which households and campers are already on file. Reads only.
 *   mode "commit":  imports one chunk of households through import_roster_chunk,
 *                   which re-checks the role, matches people already on file and
 *                   is safe to retry (same importId + chunk returns the first result).
 * camp_id always comes from the signed-in staff member's active camp.
 */
export async function POST(request: Request) {
  const resolved = await resolveCampWithRolesOrRespond(["registrar"]);
  if (resolved.response) return resolved.response;
  const { camp } = resolved;

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  const checked = validateHouseholds(body.households);
  if (checked.error) return NextResponse.json({ error: checked.error }, { status: 400 });
  const households = checked.households!;
  const supabase = (await createServerSupabaseClient()) as any;

  if (body.mode === "preview") {
    return NextResponse.json(await preview(supabase, camp.campId, households), { headers: NO_STORE });
  }
  if (body.mode !== "commit") return NextResponse.json({ error: "Unknown mode." }, { status: 400 });

  const importId = typeof body.importId === "string" && isUuid(body.importId) ? body.importId : null;
  const chunk = typeof body.chunk === "number" && Number.isInteger(body.chunk) && body.chunk >= 0 && body.chunk <= 1000 ? body.chunk : null;
  const seasonYear = body.seasonYear === null || body.seasonYear === undefined ? null
    : typeof body.seasonYear === "number" && Number.isInteger(body.seasonYear) && body.seasonYear >= 2000 && body.seasonYear <= 2100 ? body.seasonYear : undefined;
  if (!importId || chunk === null || seasonYear === undefined) {
    return NextResponse.json({ error: "Import id, part number or year is missing." }, { status: 400 });
  }
  const fileName = typeof body.fileName === "string" ? body.fileName.slice(0, 300) : "";

  const { data, error } = await supabase.rpc("import_roster_chunk", {
    p_camp_id: camp.campId,
    p_import_id: importId,
    p_chunk: chunk,
    p_file_name: fileName,
    p_season_year: seasonYear,
    p_households: households,
  });
  if (error) {
    if (isSetupIncompleteError(error)) return setupIncompleteResponse(error);
    const status = error.code === "42501" ? 403 : error.code === "22023" ? 400 : 500;
    console.error("[roster-import] chunk failed", { code: error.code, message: error.message });
    return NextResponse.json(
      { error: status === 500 ? "This part of the import couldn't be saved. Nothing in it was added. Try again." : error.message },
      { status },
    );
  }
  return NextResponse.json({ result: data }, { headers: NO_STORE });
}

type PreviewHousehold = { familyOnFile: boolean; campersOnFile: number };

async function preview(supabase: any, campId: string, households: ImportHousehold[]) {
  const emails = [...new Set(households.flatMap((h) => h.guardians.map((g) => g.email).filter(Boolean)))];
  const lastNames = [...new Set(households.flatMap((h) => h.campers.map((c) => c.last_name)))];
  const knownEmails = new Set<string>();
  const knownCampers = new Set<string>();

  for (let i = 0; i < emails.length; i += 100) {
    const { data } = await supabase.from("guardians").select("email").eq("camp_id", campId).in("email", emails.slice(i, i + 100));
    for (const row of data ?? []) knownEmails.add(String(row.email).trim().toLowerCase());
  }
  for (let i = 0; i < lastNames.length; i += 100) {
    const { data } = await supabase
      .from("campers")
      .select("legal_first_name,legal_last_name,birth_date")
      .eq("camp_id", campId)
      .in("legal_last_name", lastNames.slice(i, i + 100));
    for (const row of data ?? []) {
      knownCampers.add(camperKey({ first_name: String(row.legal_first_name).trim(), last_name: String(row.legal_last_name).trim(), birth_date: row.birth_date }));
    }
  }

  const result: PreviewHousehold[] = households.map((h) => {
    const campersOnFile = h.campers.filter((c) => knownCampers.has(camperKey(c))).length;
    return { familyOnFile: h.guardians.some((g) => g.email && knownEmails.has(g.email)) || campersOnFile > 0, campersOnFile };
  });
  return { households: result };
}
