import { NextResponse } from "next/server";
import { z } from "zod";

import { createAdminClient } from "@/lib/supabase/server";
import { planBalanceReminders, planDocumentReminders, queueReminders } from "@/lib/reminders-server";
import { requireFinanceAdmin, badRequest } from "../../../stripe/_guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const BodySchema = z.object({
  kind: z.enum(["balance", "documents"]),
  /** One household's invoice; omitted means everyone who qualifies. Balance only. */
  invoiceId: z.string().uuid().optional(),
  /** false (the default) only counts who would get it; true queues the emails. */
  send: z.boolean().optional(),
});

/**
 * Staff-pressed reminders, never scheduled. The page calls this twice: once
 * to show "this goes to N families" in a confirm box, then with `send: true`
 * after the person agrees. Each send re-plans from the current data, so a
 * family that paid in between is not chased.
 */
export async function POST(req: Request) {
  const guard = await requireFinanceAdmin();
  if (!guard.ok) return guard.response;

  const parsed = BodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return badRequest("kind is required");
  const { kind, invoiceId, send } = parsed.data;
  if (kind === "documents" && invoiceId) return badRequest("Documents reminders go to every household at once");

  const campId = guard.membership.campId;
  const db = createAdminClient();

  try {
    const plan =
      kind === "balance"
        ? await planBalanceReminders(db, campId, invoiceId)
        : await planDocumentReminders(db, campId, { withUploadLinks: Boolean(send) });
    const summary = {
      families: plan.messages.length,
      recipients: plan.messages.reduce((n, m) => n + m.recipients.length, 0),
      households: plan.messages.map((m) => m.householdName),
      unreachable: plan.unreachable,
    };
    if (!send) return NextResponse.json({ ...summary, queued: 0 });

    const queued = await queueReminders(db, campId, kind, plan, guard.userId);
    return NextResponse.json({ ...summary, queued });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not prepare the reminders";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
