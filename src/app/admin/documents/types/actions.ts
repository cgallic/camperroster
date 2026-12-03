"use server";

import { revalidatePath } from "next/cache";
import { getCurrentCamp, isSetupIncompleteError, rolesForArea } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { normalizeRequiredWhen } from "@/lib/document-carry-over";

export type ActionResult = { ok: true; message: string } | { ok: false; message: string };

/**
 * Sets or clears "required only when an answer matches" on one camper
 * document type. The camp comes from the session, never the request, and the
 * update is pinned to it.
 */
export async function saveRequiredWhen(typeId: string, raw: unknown): Promise<ActionResult> {
  let campId: string;
  try {
    const camp = await getCurrentCamp();
    if (!camp) return { ok: false, message: "Sign in to change document types." };
    if (!rolesForArea("admin").includes(camp.role as never)) return { ok: false, message: "Your role cannot change document types." };
    campId = camp.campId;
  } catch (err) {
    if (isSetupIncompleteError(err)) return { ok: false, message: "This camp's database setup is incomplete." };
    throw err;
  }
  if (typeof typeId !== "string" || !typeId) return { ok: false, message: "Choose a document type." };

  const rule = raw === null ? null : normalizeRequiredWhen(raw);
  if (raw !== null && !rule) return { ok: false, message: "Pick a question and the answer that makes it required." };
  if (rule && rule.op === "in" && rule.values.length === 0) return { ok: false, message: "Pick at least one answer." };

  const supabase = await createClient();
  const { data, error } = await (supabase.from("document_types") as any)
    .update({ required_when: rule })
    .eq("id", typeId)
    .eq("camp_id", campId)
    .eq("applies_to", "camper")
    .select("id")
    .maybeSingle();
  if (error) {
    if (/required_when/.test(error.message ?? "")) {
      return { ok: false, message: "This needs the latest database update before it can be saved." };
    }
    return { ok: false, message: "Could not save that. Please try again." };
  }
  if (!data) return { ok: false, message: "Nothing was saved. The document type may have been removed." };

  revalidatePath("/admin/documents/types");
  revalidatePath("/admin/documents");
  return { ok: true, message: rule ? "Saved. Only campers whose answer matches owe it." : "Saved. Every camper owes it." };
}
