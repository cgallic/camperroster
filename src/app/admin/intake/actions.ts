"use server";

import { revalidatePath } from "next/cache";
import { requireArea } from "@/lib/auth";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import { placeNewRegistrations } from "@/lib/intake-placement";
import { repriceForRegistration } from "@/lib/invoicing";
import { answerLabel } from "@/lib/form-family-intake";
import { humanizeIntakeValue } from "@/lib/intake";
import { readStoredFlags } from "@/lib/form-flags";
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

  // A camper not accepted, or accepted onto the waitlist, is not billed;
  // one placed in a cabin is.
  await repriceForRegistration(createAdminClient(), campId, registrationId);

  revalidatePath("/admin/intake");
  revalidatePath("/admin");
  revalidatePath("/admin/cabins");
  revalidatePath("/admin/finance");
  return { ok: true, message: `${message} No email was sent.` };
}

export type SubmissionDetail =
  | {
      ok: true;
      formTitle: string;
      submittedAt: string | null;
      answers: Array<{ label: string; value: string }>;
      flags: Array<{ label: string; answer: string; camperName: string | null }>;
      documents: Array<{ name: string; status: string }>;
    }
  | { ok: false; message: string };

/**
 * Every answer on the form behind one intake row, with its flags and, for a
 * camper, the camper's documents. Read-only and scoped to the signed-in
 * user's current camp. A sibling's row finds the household form through the
 * family's other registrations, the same place Current Intake shows its flags.
 */
export async function loadSubmissionDetail(kind: "registration" | "volunteer", id: string): Promise<SubmissionDetail> {
  const { campId } = await requireArea("admin", "/admin/intake");
  const supabase = await createClient();
  const notFound = { ok: false as const, message: "No form answers were found for this row." };

  let submission: Record<string, any> | null = null;
  let camperId: string | null = null;
  if (kind === "registration") {
    const { data: reg } = await supabase
      .from("registrations")
      .select("id, camper_id, campers(family_id)")
      .eq("camp_id", campId)
      .eq("id", id)
      .maybeSingle();
    if (!reg) return { ok: false, message: "That registration was not found." };
    camperId = (reg as any).camper_id ?? null;
    const familyId = ((Array.isArray((reg as any).campers) ? (reg as any).campers[0] : (reg as any).campers) ?? {}).family_id ?? null;
    let registrationIds = [id];
    if (familyId) {
      const { data: siblings } = await supabase
        .from("registrations")
        .select("id, campers!inner(family_id)")
        .eq("camp_id", campId)
        .eq("campers.family_id", familyId);
      registrationIds = [...new Set([id, ...((siblings ?? []) as any[]).map((r) => String(r.id))])];
    }
    const { data } = await supabase
      .from("form_submissions")
      .select("*")
      .eq("camp_id", campId)
      .in("registration_id", registrationIds)
      .order("submitted_at", { ascending: false, nullsFirst: false })
      .limit(1);
    submission = ((data ?? []) as any[])[0] ?? null;
  } else {
    const { data } = await supabase
      .from("form_submissions")
      .select("*")
      .eq("camp_id", campId)
      .eq("staff_application_id", id)
      .order("submitted_at", { ascending: false, nullsFirst: false })
      .limit(1);
    submission = ((data ?? []) as any[])[0] ?? null;
  }
  if (!submission) return notFound;

  const [{ data: form }, { data: fields }, documents] = await Promise.all([
    supabase.from("form_definitions").select("title").eq("camp_id", campId).eq("id", submission.form_id).maybeSingle(),
    supabase
      .from("form_fields")
      .select("field_key, label, field_type, display_order")
      .eq("camp_id", campId)
      .eq("form_id", submission.form_id)
      .order("display_order"),
    camperId ? loadCamperDocuments(supabase, campId, camperId) : Promise.resolve([]),
  ]);

  const answers = (submission.answers && typeof submission.answers === "object" ? submission.answers : {}) as Record<string, unknown>;
  const ordered = ((fields ?? []) as any[]).filter((f) => !["heading", "paragraph", "section"].includes(String(f.field_type)));
  const labels = new Map<string, string>(ordered.map((f) => [String(f.field_key), String(f.label)]));
  const order = new Map<string, number>(ordered.map((f, i) => [String(f.field_key), i]));
  const position = (key: string) => order.get(key) ?? order.get(key.split("__")[0]) ?? Number.MAX_SAFE_INTEGER;
  const keys = Object.keys(answers).sort((a, b) => position(a) - position(b) || a.localeCompare(b));

  return {
    ok: true,
    formTitle: String((form as any)?.title ?? "Form"),
    submittedAt: submission.submitted_at ?? submission.created_at ?? null,
    answers: keys.map((key) => ({ label: answerLabel(labels, key), value: humanizeIntakeValue(answers[key]) })),
    flags: readStoredFlags(submission.flags).map((f) => ({ label: f.label, answer: f.answer, camperName: f.camper_name ?? null })),
    documents,
  };
}

/**
 * Each camper document the camp asks for, with this camper's newest record's
 * status, or "missing" when nothing is on file yet.
 */
async function loadCamperDocuments(
  supabase: Awaited<ReturnType<typeof createClient>>,
  campId: string,
  camperId: string,
): Promise<Array<{ name: string; status: string }>> {
  const [{ data: types }, { data: records }] = await Promise.all([
    supabase.from("document_types").select("id, name, applies_to, display_order").eq("camp_id", campId).order("display_order"),
    supabase
      .from("document_records")
      .select("document_type_id, status, updated_at")
      .eq("camp_id", campId)
      .eq("camper_id", camperId)
      .order("updated_at", { ascending: false }),
  ]);
  const newest = new Map<string, string>();
  for (const r of (records ?? []) as any[]) if (!newest.has(String(r.document_type_id))) newest.set(String(r.document_type_id), String(r.status ?? "missing"));
  return ((types ?? []) as any[])
    .filter((t) => (t.applies_to ?? "camper") === "camper")
    .map((t) => ({ name: String(t.name), status: newest.get(String(t.id)) ?? "missing" }));
}
