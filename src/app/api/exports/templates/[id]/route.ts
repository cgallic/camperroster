import { NextResponse } from "next/server";
import { requireExportAccess } from "../../_guard";
import { parseDefinition } from "@/lib/custom-reports";
import { cleanName, templatesError } from "../_shared";

export const dynamic = "force-dynamic";

const SELECT = "id, name, definition, created_at, updated_at";
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Renames a saved report or replaces its definition. */
export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!UUID_RE.test(id)) return NextResponse.json({ error: "Unknown report" }, { status: 404 });
  const guard = await requireExportAccess();
  if (!guard.ok) return guard.response;

  const body = (await req.json().catch(() => null)) as { name?: unknown; definition?: unknown } | null;
  const patch: Record<string, unknown> = {};
  if (body?.name !== undefined) {
    const name = cleanName(body.name);
    if (!name) return NextResponse.json({ error: "Give the report a name" }, { status: 400 });
    patch.name = name;
  }
  if (body?.definition !== undefined) patch.definition = parseDefinition(body.definition);
  if (!Object.keys(patch).length) return NextResponse.json({ error: "Nothing to change" }, { status: 400 });

  const { data, error } = await guard.supabase
    .from("report_templates" as never)
    .update(patch as never)
    .eq("id", id)
    .eq("camp_id", guard.membership.campId)
    .select(SELECT)
    .maybeSingle();
  const failed = templatesError(error);
  if (failed) return failed;
  if (!data) return NextResponse.json({ error: "Unknown report" }, { status: 404 });
  return NextResponse.json({ template: data });
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!UUID_RE.test(id)) return NextResponse.json({ error: "Unknown report" }, { status: 404 });
  const guard = await requireExportAccess();
  if (!guard.ok) return guard.response;

  const { data, error } = await guard.supabase
    .from("report_templates" as never)
    .delete()
    .eq("id", id)
    .eq("camp_id", guard.membership.campId)
    .select("id");
  const failed = templatesError(error);
  if (failed) return failed;
  if (!(data as unknown[] | null)?.length) return NextResponse.json({ error: "Unknown report" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
