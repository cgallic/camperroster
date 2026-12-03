import { NextResponse } from "next/server";

/**
 * Prod migrations are applied by hand after merge, so the table can be missing
 * for a while. Say so plainly instead of failing with a database error.
 */
export function templatesError(error: { code?: string; message?: string } | null) {
  if (!error) return null;
  if (error.code === "42P01" || error.code === "PGRST205" || /report_templates/.test(error.message ?? "")) {
    return NextResponse.json({ error: "Saved reports are not set up yet. Try again after the next update." }, { status: 503 });
  }
  if (error.code === "23505") {
    return NextResponse.json({ error: "A saved report already has that name" }, { status: 409 });
  }
  return NextResponse.json({ error: error.message ?? "Could not save that report" }, { status: 400 });
}

export function cleanName(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const name = raw.replace(/\s+/g, " ").trim().slice(0, 120);
  return name || null;
}
