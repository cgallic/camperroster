"use server";

import { revalidatePath } from "next/cache";
import { requireArea } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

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
