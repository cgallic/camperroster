"use server";

/* eslint-disable @typescript-eslint/no-explicit-any */
import { revalidatePath } from "next/cache";
import { getCurrentCamp, isSetupIncompleteError } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { isAutomaticMessageSwitch, withAutomaticMessage } from "@/lib/automatic-messages";

export type ToggleResult = { ok: true; message: string } | { ok: false; message: string };

/** Turns one automatic message on or off. Directors only; the camp comes from the session. */
export async function setAutomaticMessage(key: unknown, on: unknown): Promise<ToggleResult> {
  if (!isAutomaticMessageSwitch(key) || typeof on !== "boolean") {
    return { ok: false, message: "That message cannot be switched on or off." };
  }
  let camp;
  try {
    camp = await getCurrentCamp();
  } catch (err) {
    if (isSetupIncompleteError(err)) return { ok: false, message: "This camp's database setup is incomplete." };
    throw err;
  }
  if (!camp) return { ok: false, message: "Sign in as the camp director to change this." };
  if (camp.role !== "director") return { ok: false, message: "Only the camp director can turn messages on or off." };

  const supabase = (await createClient()) as any;
  const { data: current, error: readError } = await supabase
    .from("camps")
    .select("automatic_message_settings")
    .eq("id", camp.campId)
    .maybeSingle();
  if (readError) {
    return { ok: false, message: "On/off switches are not set up in the database yet. Nothing was changed." };
  }

  const { data, error } = await supabase
    .from("camps")
    .update({ automatic_message_settings: withAutomaticMessage(current?.automatic_message_settings, key, on) })
    .eq("id", camp.campId)
    .select("id")
    .maybeSingle();
  if (error) return { ok: false, message: `Nothing was changed. ${error.message}` };
  if (!data) return { ok: false, message: "Nothing was changed. Your account cannot change this camp." };

  revalidatePath("/admin/settings/messages");
  return { ok: true, message: on ? "Turned on." : "Turned off." };
}
