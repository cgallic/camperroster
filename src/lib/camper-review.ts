import type { RaisedFlag } from "./form-flags.ts";

/**
 * Holding a camper for leadership review. When a family's answers raise a
 * flag (special needs, prescription medication, an aide in school), that
 * camper's registration is saved with review_status 'needs_review' instead of
 * going straight into a cabin. The invoice and receipt still go out; the
 * receipt says leadership will follow up. Current Intake then records Accept
 * (the normal cabin placement runs) or Not accepted. Neither sends an email.
 *
 * A camp can turn this off with camps.features.hold_flagged_campers = false.
 *
 * Pure functions only, so the rules can be tested without a database.
 */

export const REVIEW_STATUSES = ["needs_review", "accepted", "not_accepted"] as const;
export type ReviewStatus = (typeof REVIEW_STATUSES)[number];

export const REVIEW_DECISIONS = ["accepted", "not_accepted"] as const;
export type ReviewDecision = (typeof REVIEW_DECISIONS)[number];

/** The one sentence the family's receipt gets when a camper is held. */
export const UNDER_REVIEW_RECEIPT_LINE = "Our leadership team will review this registration and follow up with you.";

/** Reads registrations.review_status defensively; anything else means "never held". */
export function readReviewStatus(raw: unknown): ReviewStatus | null {
  return typeof raw === "string" && (REVIEW_STATUSES as readonly string[]).includes(raw) ? (raw as ReviewStatus) : null;
}

/**
 * The registrations to hold: every one a flag is tied to, after
 * attachRegistrations has filled in registration_id (a household question goes
 * on the first camper, the same place Current Intake shows it). Nothing is held
 * when the camp switched holding off.
 */
export function heldRegistrationIds(flags: readonly RaisedFlag[], holdEnabled: boolean): string[] {
  if (!holdEnabled) return [];
  return [...new Set(flags.map((f) => f.registration_id).filter((id): id is string => Boolean(id)))];
}

/** The registrations public intake still places in a cabin right away. */
export function registrationsToPlace(registrationIds: readonly string[], held: readonly string[]): string[] {
  const hold = new Set(held);
  return registrationIds.filter((id) => !hold.has(id));
}

/** Why this decision cannot be recorded, or null when it can. */
export function reviewDecisionError(current: ReviewStatus | null): string | null {
  if (current === null) return "This camper is not waiting for review.";
  if (current === "accepted") return "Already accepted.";
  if (current === "not_accepted") return "Already marked not accepted.";
  return null;
}

/** What the registration row becomes for each decision. */
export type ReviewDecisionPatch = {
  review_status: ReviewDecision;
  review_decided_by: string | null;
  review_decided_at: string;
  status?: "not_accepted";
};

export function reviewDecisionPatch(decision: ReviewDecision, userId: string | null, now: string): ReviewDecisionPatch {
  const patch: ReviewDecisionPatch = { review_status: decision, review_decided_by: userId, review_decided_at: now };
  if (decision === "not_accepted") patch.status = "not_accepted";
  return patch;
}

/**
 * A mailto link for the director to write to the family themselves after a
 * decision. Nothing is sent by the app. Null without an address.
 */
export function familyEmailDraftHref(email: string | null | undefined, camperName: string): string | null {
  const to = (email ?? "").trim();
  if (!to || /[\s?&]/.test(to)) return null;
  return `mailto:${to}?subject=${encodeURIComponent(`${camperName}'s camp registration`)}`;
}
