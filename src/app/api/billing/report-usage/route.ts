import { NextResponse } from "next/server";

import { timingSafeEqual } from "@/lib/email";
import { CAMPER_METER_EVENT, getStripe, isStripeNotConfiguredError } from "@/lib/stripe";
import { billableCampers, campYear, campYearStart, usageEventId, usageToReport } from "@/lib/billing-usage";
import {
  countRegisteredCampers,
  getReportedCampers,
  listBillableSubscriptions,
  setReportedCampers,
} from "@/app/api/billing/data";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Hourly cron: tells Stripe about each camper newly past a camp's free 25 for
 * the camp year. Stripe bills the meter's total once a month, so a month with
 * no new registrations is a $0 invoice.
 *
 * Each report carries an idempotency identifier built from the running total,
 * so a retried run (or a crash between Stripe and the database write) cannot
 * bill the same campers twice. Only camps with a live subscription are
 * reported; a camp with no card yet is caught up the first run after it adds one.
 */
export async function GET(req: Request) {
  const expected = process.env.CRON_SECRET;
  if (!expected) return NextResponse.json({ error: "CRON_SECRET is not configured" }, { status: 503 });
  const header = req.headers.get("authorization") ?? "";
  const presented = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!timingSafeEqual(presented, expected)) return NextResponse.json({ error: "Not authorised" }, { status: 401 });

  let stripe: ReturnType<typeof getStripe>;
  try {
    stripe = getStripe();
  } catch (err) {
    if (isStripeNotConfiguredError(err)) return NextResponse.json({ skipped: "stripe_not_configured" });
    throw err;
  }

  const now = new Date();
  const year = campYear(now);
  const since = campYearStart(year);
  const results: Array<{ camp_id: string; reported: number; error?: string }> = [];

  for (const sub of await listBillableSubscriptions()) {
    try {
      const billable = billableCampers(await countRegisteredCampers(sub.camp_id, since));
      const already = await getReportedCampers(sub.camp_id, year);
      const delta = usageToReport(billable, already);
      if (delta > 0) {
        await stripe.billing.meterEvents.create({
          event_name: CAMPER_METER_EVENT,
          identifier: usageEventId(sub.camp_id, year, billable),
          timestamp: Math.floor(now.getTime() / 1000),
          payload: { stripe_customer_id: sub.stripe_customer_id as string, value: String(delta) },
        });
        await setReportedCampers(sub.camp_id, year, billable);
      }
      results.push({ camp_id: sub.camp_id, reported: delta });
    } catch (err) {
      const message = err instanceof Error ? err.message : "failed";
      console.error("[billing] usage report failed", sub.camp_id, message);
      results.push({ camp_id: sub.camp_id, reported: 0, error: message });
    }
  }

  return NextResponse.json({ camp_year: year, results });
}
