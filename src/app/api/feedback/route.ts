/* eslint-disable @typescript-eslint/no-explicit-any */
import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { getCurrentUser, resolveCampOrRespond } from "@/lib/auth";
import { feedbackSummary, parseFeedback } from "@/lib/feedback";
import { notifyInbound } from "@/lib/notify";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/**
 * The staff "Feedback" button. Saves the note for the camp's directors and
 * alerts Camper Roster through the same internal alert as new signups.
 */
export async function POST(req: Request) {
  const resolved = await resolveCampOrRespond();
  if (resolved.response) return resolved.response;
  const camp = resolved.camp;

  const parsed = parseFeedback(await req.json().catch(() => null));
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  const input = parsed.data;

  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in to send feedback." }, { status: 401 });

  // The id is made here: only directors may read the table, so the insert
  // cannot ask for the new row back.
  const id = randomUUID();
  const supabase = await createClient();
  const { error } = await (supabase as any)
    .from("feedback_reports")
    .insert({
      id,
      camp_id: camp.campId,
      user_id: user.id,
      page_url: input.pageUrl,
      message: input.message,
      user_agent: input.userAgent,
    });
  const saved = !error;
  // A database without the table yet still sends the alert, so nothing is lost.
  if (error) console.error("Feedback could not be saved:", error.message);

  await notifyInbound({
    kind: "feedback",
    summary: feedbackSummary({
      campName: camp.campName,
      email: user.email,
      role: camp.role,
      pageUrl: input.pageUrl,
      message: input.message,
    }),
    details: {
      feedback_id: saved ? id : null,
      camp_id: camp.campId,
      camp_slug: camp.slug,
      user_id: user.id,
      page_url: input.pageUrl,
      message: input.message,
      user_agent: input.userAgent,
    },
  });

  if (!saved && !process.env.INBOUND_WEBHOOK_URL) {
    return NextResponse.json({ error: "Your feedback could not be sent. Please try again." }, { status: 500 });
  }
  return NextResponse.json({ ok: true, id: saved ? id : null });
}
