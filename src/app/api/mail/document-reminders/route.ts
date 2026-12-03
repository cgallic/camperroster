import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { timingSafeEqual } from "@/lib/email";
import { runScheduledDocumentReminders } from "@/lib/document-reminder-schedule-server";

export const dynamic = "force-dynamic";

/**
 * Daily cron target for the scheduled missing-documents reminders (Camp
 * settings > Automatic messages). It only queues approved messages in the
 * outbox; /api/mail/dispatch sends them on its next run.
 *
 * Authenticated by CRON_SECRET exactly like /api/mail/dispatch: there is no
 * user session behind a cron call.
 */
async function handle(req: Request) {
  const expected = process.env.CRON_SECRET;
  if (!expected) {
    return NextResponse.json({ error: "CRON_SECRET is not configured" }, { status: 503 });
  }

  const header = req.headers.get("authorization") ?? "";
  const presented = header.startsWith("Bearer ")
    ? header.slice(7)
    : req.headers.get("x-cron-secret") ?? "";

  if (!timingSafeEqual(presented, expected)) {
    return NextResponse.json({ error: "Not authorised" }, { status: 401 });
  }

  const db = createAdminClient();
  const today = new Date().toISOString().slice(0, 10);
  const result = await runScheduledDocumentReminders(db, today);
  return NextResponse.json({ today, ...result });
}

export async function POST(req: Request) {
  return handle(req);
}

/** Vercel Cron issues a GET, so both verbs are accepted. */
export async function GET(req: Request) {
  return handle(req);
}
