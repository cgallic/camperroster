"use server";

import { revalidatePath } from "next/cache";
import { requireArea } from "@/lib/auth";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import { placeNewRegistrations } from "@/lib/intake-placement";
import {
  REVIEW_DECISIONS,
  readReviewStatus,
  reviewDecisionError,
  reviewDecisionPatch,
  type ReviewDecision,
} from "@/lib/camper-review";

export type ReviewResult = { ok: true; message: string } | { ok: false; message: string };

/**
 * Records that someone looked at a submission's flagged answers, so it leaves
 * the "Flagged" list and Director Home's count. It changes nothing else.
 */
export async function markFlagsReviewed(submissionId: string): Promise<ReviewResult> {
  const { campId } = await requireArea("admin", "/admin/intake");
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();

  const { data, error } = await supabase
    .from("form_submissions")
    .update({ flags_reviewed_by: auth.user?.id ?? null, flags_reviewed_at: new Date().toISOString() })
    .eq("id", submissionId)
    .eq("camp_id", campId)
    .is("flags_reviewed_at", null)
    .select("id")
    .maybeSingle();
  if (error) return { ok: false, message: error.message };
  if (!data) return { ok: false, message: "Already marked reviewed." };

  revalidatePath("/admin/intake");
  revalidatePath("/admin");
  return { ok: true, message: "Marked reviewed." };
}

/**
 * Accept or Not accepted for a camper held for leadership review. Accept runs
 * the same cabin placement public intake runs for everyone else; Not accepted
 * only records the decision. Neither sends an email.
 */
export async function decideHeldCamper(registrationId: string, decision: ReviewDecision): Promise<ReviewResult> {
  const { campId } = await requireArea("admin", "/admin/intake");
  if (!(REVIEW_DECISIONS as readonly string[]).includes(decision)) return { ok: false, message: "Choose Accept or Not accepted." };
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();

  const { data: row, error: readError } = await supabase
    .from("registrations")
    .select("id, review_status")
    .eq("id", registrationId)
    .eq("camp_id", campId)
    .maybeSingle();
  if (readError) return { ok: false, message: "Camper review is not set up yet. Nothing was changed." };
  if (!row) return { ok: false, message: "That registration was not found." };
  const refusal = reviewDecisionError(readReviewStatus(row.review_status));
  if (refusal) return { ok: false, message: refusal };

  // Only while it is still waiting, so two clicks cannot both decide.
  const { data: updated, error } = await supabase
    .from("registrations")
    .update(reviewDecisionPatch(decision, auth.user?.id ?? null, new Date().toISOString()))
    .eq("id", registrationId)
    .eq("camp_id", campId)
    .eq("review_status", "needs_review")
    .select("id");
  if (error) return { ok: false, message: error.message };
  if (!updated || updated.length === 0) return { ok: false, message: "Someone else just decided this camper. Reload and try again." };

  let message = decision === "accepted" ? "Accepted." : "Marked not accepted.";
  if (decision === "accepted") {
    // The service client, as public intake uses: placement writes cabin and
    // waitlist rows, and every query in it is scoped to this camp.
    try {
      const admin = createAdminClient();
      const { data: season } = await admin
        .from("seasons")
        .select("id")
        .eq("camp_id", campId)
        .eq("is_active", true)
        .limit(1)
        .maybeSingle();
      const [outcome] = await placeNewRegistrations(admin, campId, season?.id ?? null, [registrationId]);
      message = outcome?.cabinId
        ? "Accepted and placed in a cabin."
        : outcome?.waitlisted
          ? "Accepted. No cabin had a bed, so they are on the waitlist."
          : "Accepted. Place them from the cabin board.";
    } catch (placementError) {
      console.error("Camper accepted but could not be placed:", placementError);
      message = "Accepted, but they could not be placed. Place them from the cabin board.";
    }
  }

  revalidatePath("/admin/intake");
  revalidatePath("/admin");
  revalidatePath("/admin/cabins");
  return { ok: true, message: `${message} No email was sent.` };
}
