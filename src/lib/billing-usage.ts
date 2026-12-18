import { FREE_CAMPERS_PER_YEAR } from "./stripe-plan-constants.ts";

/**
 * The arithmetic of per-camper billing, kept pure so it is tested on its own.
 *
 * A camp year runs September 1 to August 31 (UTC), so registrations that open
 * in the fall count toward the next summer. The first FREE_CAMPERS_PER_YEAR
 * registered campers of each camp year are free; every one after that is
 * billed once, in the month it is first seen.
 */

/** Label of the camp year a moment falls in: the summer it leads to. */
export function campYear(at: Date): number {
  const y = at.getUTCFullYear();
  return at.getUTCMonth() >= 8 ? y + 1 : y;
}

/** First instant of a camp year (September 1 of the year before its summer). */
export function campYearStart(year: number): Date {
  return new Date(Date.UTC(year - 1, 8, 1));
}

/** Campers this camp year that are billed, after the free allowance. */
export function billableCampers(registeredThisYear: number): number {
  return Math.max(0, Math.floor(registeredThisYear) - FREE_CAMPERS_PER_YEAR);
}

/**
 * How many campers to report to Stripe now. Never negative: a withdrawn camper
 * who was already billed is not credited back here (that is a refund, by hand).
 */
export function usageToReport(billableNow: number, alreadyReported: number): number {
  return Math.max(0, billableNow - Math.max(0, alreadyReported));
}

/** Idempotency key for one report, so a retried run is not billed twice. */
export function usageEventId(campId: string, year: number, billableNow: number): string {
  return `cr-usage-${campId}-${year}-${billableNow}`;
}
