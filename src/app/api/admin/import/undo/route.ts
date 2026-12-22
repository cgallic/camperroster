import { NextResponse } from "next/server";
import { isSetupIncompleteError, resolveCampWithRolesOrRespond, setupIncompleteResponse } from "@/lib/auth";
import { isUuid } from "@/lib/name-search";
import { createServerSupabaseClient } from "@/lib/supabase-server";

export const dynamic = "force-dynamic";

/**
 * Takes a roster import back out: removes the families, parents and campers it
 * created, except anyone who has since registered, paid or had documents uploaded.
 */
export async function POST(request: Request) {
  const resolved = await resolveCampWithRolesOrRespond(["registrar"]);
  if (resolved.response) return resolved.response;
  const body = await request.json().catch(() => ({}));
  const importId = typeof body?.importId === "string" && isUuid(body.importId) ? body.importId : null;
  if (!importId) return NextResponse.json({ error: "Missing import." }, { status: 400 });

  const supabase = (await createServerSupabaseClient()) as any;
  const { data, error } = await supabase.rpc("undo_roster_import", { p_camp_id: resolved.camp.campId, p_import_id: importId });
  if (error) {
    if (isSetupIncompleteError(error)) return setupIncompleteResponse(error);
    const status = error.code === "42501" ? 403 : error.code === "P0002" ? 404 : error.code === "22023" ? 400 : 500;
    console.error("[roster-import] undo failed", { code: error.code, message: error.message });
    return NextResponse.json({ error: status === 500 ? "The import couldn't be undone. Try again." : error.message }, { status });
  }
  return NextResponse.json({ result: data }, { headers: { "Cache-Control": "private, no-store" } });
}
