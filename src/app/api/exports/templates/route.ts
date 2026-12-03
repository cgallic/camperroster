import { NextResponse } from "next/server";
import { requireExportAccess } from "../_guard";
import { parseDefinition } from "@/lib/custom-reports";
import { cleanName, templatesError } from "./_shared";

export const dynamic = "force-dynamic";

const SELECT = "id, name, definition, created_at, updated_at";

/** The camp's saved reports, by name. */
export async function GET() {
  const guard = await requireExportAccess();
  if (!guard.ok) return guard.response;

  const { data, error } = await guard.supabase
    .from("report_templates" as never)
    .select(SELECT)
    .eq("camp_id", guard.membership.campId)
    .order("name");
  const failed = templatesError(error);
  if (failed) return failed;
  return NextResponse.json({ templates: data ?? [] });
}

/** Saves a new report: `{ name, definition }`. Duplicating is a POST with a copy. */
export async function POST(req: Request) {
  const guard = await requireExportAccess();
  if (!guard.ok) return guard.response;

  const body = (await req.json().catch(() => null)) as { name?: unknown; definition?: unknown } | null;
  const name = cleanName(body?.name);
  if (!name) return NextResponse.json({ error: "Give the report a name" }, { status: 400 });
  const definition = parseDefinition(body?.definition);

  const { data, error } = await guard.supabase
    .from("report_templates" as never)
    .insert({ camp_id: guard.membership.campId, name, definition, created_by: guard.userId } as never)
    .select(SELECT)
    .single();
  const failed = templatesError(error);
  if (failed) return failed;
  return NextResponse.json({ template: data }, { status: 201 });
}
