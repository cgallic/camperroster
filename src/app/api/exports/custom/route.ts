import { NextResponse } from "next/server";
import { requireExportAccess } from "../_guard";
import { parseDefinition, tabulate, toCsv } from "@/lib/custom-reports";
import { loadReportData } from "@/lib/custom-reports-data";

export const dynamic = "force-dynamic";

/**
 * `POST /api/exports/custom` runs a custom report: `{ definition, format }`.
 * The answer is the table as JSON for the screen, or the same table as CSV
 * when `format` is "csv". Nothing is saved here; templates live under
 * /api/exports/templates.
 */
export async function POST(req: Request) {
  const guard = await requireExportAccess();
  if (!guard.ok) return guard.response;

  const body = (await req.json().catch(() => null)) as { definition?: unknown; format?: unknown; name?: unknown } | null;
  const definition = parseDefinition(body?.definition);
  if (!definition.columns.length) {
    return NextResponse.json({ error: "Pick at least one column" }, { status: 400 });
  }

  try {
    const data = await loadReportData(guard.supabase as never, guard.membership.campId);
    const table = tabulate(data.rows[definition.population], definition, data.catalog[definition.population]);

    if (body?.format === "csv") {
      const csv = toCsv(table.headers, table.rows);
      const base =
        String(typeof body?.name === "string" && body.name.trim() ? body.name : "custom-report")
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-+|-+$/g, "")
          .slice(0, 60) || "custom-report";
      const filename = `${base}-${new Date().toISOString().slice(0, 10)}.csv`;
      // A BOM so Excel opens accented names correctly.
      return new NextResponse(`﻿${csv}`, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="${filename}"`,
          "Cache-Control": "no-store",
        },
      });
    }

    return NextResponse.json({ ...table, count: table.ids.length });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not run that report";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
