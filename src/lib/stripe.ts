import Stripe from "stripe";
import { FREE_CAMPERS_PER_YEAR, PER_CAMPER_USD } from "./stripe-plan-constants";

/**
 * Stripe wiring for CamperRoster.
 *
 * The camp, not the parent, is the paying customer: $3 per registered camper,
 * first 25 each camp year free, metered monthly (see the Plan section).
 *
 * Nothing in this file has a hardcoded key or a fallback key. If the
 * environment is not configured, every accessor throws StripeNotConfiguredError
 * and the caller answers 503. A missing key must never degrade into a
 * fabricated session, customer, or paid state.
 */

/**
 * Pinned Stripe API version.
 *
 * This is the version the installed stripe-node (v22.x) is typed against —
 * `LatestApiVersion` in node_modules/stripe/esm/apiVersion.d.ts. Pinning it
 * means a Stripe-side default bump cannot silently change response shapes
 * under us. Two shapes this version in particular implies, both relied on in
 * the webhook handler:
 *   - Subscription has NO top-level `current_period_end`; the period lives on
 *     each subscription item (`subscription.items.data[].current_period_end`).
 *   - Invoice has NO top-level `subscription`; it lives at
 *     `invoice.parent.subscription_details.subscription`.
 */
export const STRIPE_API_VERSION = "2026-08-26.dahlia" as const;

/** Thrown whenever a required Stripe env var is missing or blank. */
export class StripeNotConfiguredError extends Error {
  readonly code = "stripe_not_configured";
  /** The env var that is missing, e.g. "STRIPE_SECRET_KEY". */
  readonly missingEnvVar: string;

  constructor(missingEnvVar: string) {
    super(
      `Stripe is not configured: ${missingEnvVar} is unset. ` +
        `Set it in the environment before payments can be taken.`
    );
    this.name = "StripeNotConfiguredError";
    this.missingEnvVar = missingEnvVar;
  }
}

export function isStripeNotConfiguredError(err: unknown): err is StripeNotConfiguredError {
  return err instanceof StripeNotConfiguredError;
}

/** Read an env var, treating "" and whitespace as unset. */
function requireEnv(name: string): string {
  const raw = process.env[name];
  const value = typeof raw === "string" ? raw.trim() : "";
  if (!value) throw new StripeNotConfiguredError(name);
  return value;
}

function hasEnv(name: string): boolean {
  const raw = process.env[name];
  return typeof raw === "string" && raw.trim().length > 0;
}

let cachedClient: Stripe | null = null;
let cachedForKey: string | null = null;

/**
 * Lazily construct the Stripe client.
 *
 * Constructed on first use, not at module load, so importing this file in a
 * route that never reaches Stripe cannot crash a build or a cold start. Never
 * constructs with an empty key — an empty-key client produces confusing 401s
 * from Stripe instead of an honest "not configured" answer here.
 */
export function getStripe(): Stripe {
  const secretKey = requireEnv("STRIPE_SECRET_KEY");
  if (cachedClient && cachedForKey === secretKey) return cachedClient;

  cachedClient = new Stripe(secretKey, {
    apiVersion: STRIPE_API_VERSION,
    typescript: true,
    appInfo: { name: "CamperRoster", url: "https://camperroster.com" },
  });
  cachedForKey = secretKey;
  return cachedClient;
}

/** True when a secret key is present. Does not validate it against Stripe. */
export function stripeIsConfigured(): boolean {
  return hasEnv("STRIPE_SECRET_KEY");
}

/** The signing secret for POST /api/stripe/webhook (family tuition). */
export function getWebhookSecret(): string {
  return requireEnv("STRIPE_WEBHOOK_SECRET");
}

/**
 * Family tuition checkout is opt-in, separate from camp subscriptions.
 *
 * The Stripe account behind STRIPE_SECRET_KEY is CamperRoster's own (the
 * KaiBuilds account). Tuition charged there would land in our balance, not the
 * camp's, so tuition stays off until STRIPE_TUITION_ENABLED is "true" — set
 * only once the money is routed to the camp. Families pay by check meanwhile.
 */
export function tuitionPaymentsEnabled(): boolean {
  return process.env.STRIPE_TUITION_ENABLED?.trim() === "true";
}

// ---- Plan -------------------------------------------------------------------

/**
 * One plan (Connor, 2026-12-18): $3 per registered camper, the first 25
 * campers of each camp year free, $0 in any month nobody registers. No setup
 * fee, no minimum, no Starter/Pro split.
 *
 * Billed as a monthly metered subscription: the hourly usage job reports each
 * newly billable camper to a Stripe meter (see lib/billing-usage.ts), so a
 * month with no new registrations is a $0 invoice. The 25 free campers are
 * applied by that job, not by Stripe, because Stripe tiers reset every month
 * and the allowance is per camp year.
 */
export type BillingPlan = "standard";

export { FREE_CAMPERS_PER_YEAR, PER_CAMPER_USD };

export interface BillingPlanSpec {
  /** Machine value stored in camp_subscriptions.plan. */
  plan: BillingPlan;
  label: string;
  /** Dollars per billable camper. Documentation only: Stripe's Price decides the charge. */
  unitPriceUsd: number;
  /** Optional override; without it the price is found or created by lookup key. */
  priceEnvVar: "STRIPE_PRICE_STANDARD";
}

export const BILLING_PLANS: Record<BillingPlan, BillingPlanSpec> = {
  standard: {
    plan: "standard",
    label: "Camper Roster",
    unitPriceUsd: PER_CAMPER_USD,
    priceEnvVar: "STRIPE_PRICE_STANDARD",
  },
};

export function isBillingPlan(value: unknown): value is BillingPlan {
  return value === "standard";
}

/** Stripe lookup key of the $3 metered price, so it is created once and found after. */
export const STANDARD_PRICE_LOOKUP_KEY = "camperroster_per_camper_v1";
/** Event name of the Stripe meter that counts billable campers. */
export const CAMPER_METER_EVENT = "camperroster_billable_campers";

/**
 * The Stripe Price id for the plan. Uses STRIPE_PRICE_STANDARD when set;
 * otherwise finds the price by lookup key, and on a fresh Stripe account
 * creates the meter, product and price once. Idempotent: every later call
 * finds what the first one made.
 */
export async function ensureStandardPrice(stripe: Stripe = getStripe()): Promise<string> {
  if (hasEnv("STRIPE_PRICE_STANDARD")) return requireEnv("STRIPE_PRICE_STANDARD");

  const found = await stripe.prices.list({ lookup_keys: [STANDARD_PRICE_LOOKUP_KEY], active: true, limit: 1 });
  if (found.data[0]) return found.data[0].id;

  const meters = await stripe.billing.meters.list({ status: "active", limit: 100 });
  const meter =
    meters.data.find((m) => m.event_name === CAMPER_METER_EVENT) ??
    (await stripe.billing.meters.create({
      display_name: "Camper Roster billable campers",
      event_name: CAMPER_METER_EVENT,
      default_aggregation: { formula: "sum" },
      customer_mapping: { type: "by_id", event_payload_key: "stripe_customer_id" },
      value_settings: { event_payload_key: "value" },
    }));

  const price = await stripe.prices.create({
    currency: "usd",
    unit_amount: PER_CAMPER_USD * 100,
    recurring: { interval: "month", usage_type: "metered", meter: meter.id },
    lookup_key: STANDARD_PRICE_LOOKUP_KEY,
    nickname: `$${PER_CAMPER_USD} per registered camper (first ${FREE_CAMPERS_PER_YEAR} each camp year free)`,
    product_data: { name: "Camper Roster", unit_label: "camper" },
  });
  return price.id;
}

/** True when checkout can run: a secret key is set (the price provisions itself). */
export function planIsConfigured(_plan: BillingPlan): boolean {
  return stripeIsConfigured();
}

/** Map a Stripe Price back to the plan, for webhook payloads. */
export function planForPrice(price: { id?: string | null; lookup_key?: string | null } | null | undefined): BillingPlan | null {
  if (!price) return null;
  if (price.lookup_key === STANDARD_PRICE_LOOKUP_KEY) return "standard";
  const configured = process.env.STRIPE_PRICE_STANDARD?.trim();
  return configured && configured === price.id ? "standard" : null;
}

// ---- Site URL ---------------------------------------------------------------

/**
 * Absolute site origin, used to build Checkout success/cancel URLs and the
 * Billing Portal return URL. No localhost fallback: a wrong origin here sends
 * a paying director to a dead page after they pay.
 */
export function getSiteUrl(): string {
  return requireEnv("NEXT_PUBLIC_SITE_URL").replace(/\/+$/, "");
}

// ---- Two webhook endpoints ---------------------------------------------------

/**
 * This account now has two Stripe endpoints registered, and Stripe issues a
 * separate signing secret per endpoint. Verifying one endpoint's delivery with
 * the other's secret fails every time, so they are read from different vars.
 *
 *   STRIPE_WEBHOOK_SECRET          -> /api/stripe/webhook   (family tuition)
 *   STRIPE_BILLING_WEBHOOK_SECRET  -> /api/billing/webhook  (camp subscriptions)
 */
export function getBillingWebhookSecret(): string {
  return requireEnv("STRIPE_BILLING_WEBHOOK_SECRET");
}

// ---- Aliases -----------------------------------------------------------------
// The tuition payment code was written against these names. They point at the
// same lazily-built, version-pinned client above; there is no second client.

export const stripeClient = getStripe;
export const webhookSecret = getWebhookSecret;
export const siteUrl = getSiteUrl;
