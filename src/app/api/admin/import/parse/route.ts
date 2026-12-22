import { NextResponse } from "next/server";
import { resolveCampWithRolesOrRespond } from "@/lib/auth";
import { IMPORT_LIMITS } from "@/lib/roster-import";
import { readRosterFile } from "@/lib/roster-import-file";

export const dynamic = "force-dynamic";

/**
 * Step 1 of the roster import: read the uploaded CSV/XLSX and hand the grid
 * back to the page. Nothing is saved; the file is read in memory and dropped.
 */
export async function POST(request: Request) {
  const resolved = await resolveCampWithRolesOrRespond(["registrar"]);
  if (resolved.response) return resolved.response;

  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "Choose a spreadsheet to upload." }, { status: 400 });
  if (file.size === 0) return NextResponse.json({ error: "That file is empty." }, { status: 400 });
  if (file.size > IMPORT_LIMITS.maxBytes) {
    return NextResponse.json({ error: "That file is over 4 MB. Delete extra sheets or columns, or save it as CSV, and try again." }, { status: 413 });
  }
  const sheet = Number.parseInt(String(form?.get("sheet") ?? "0"), 10) || 0;
  try {
    const result = await readRosterFile(file.name, await file.arrayBuffer(), sheet, IMPORT_LIMITS.maxRows + 11);
    return NextResponse.json({ fileName: file.name.slice(0, 300), ...result }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message || "That file couldn't be read." }, { status: 422 });
  }
}
