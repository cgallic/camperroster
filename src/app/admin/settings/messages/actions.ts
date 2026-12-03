"use server";

/* eslint-disable @typescript-eslint/no-explicit-any */
import { revalidatePath } from "next/cache";
import { getCurrentCamp, isSetupIncompleteError, rolesForArea } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { isAutomaticMessageSwitch, withAutomaticMessage } from "@/lib/automatic-messages";
import { templateProblem, templateSpec, type TemplateText } from "@/lib/message-templates";
import { previewMessage, type MessagePreview } from "@/lib/message-previews";
import { MAX_REMINDER_DAYS, normalizeReminderDays } from "@/lib/document-reminder-schedule";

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

/** The signed-in staff member's camp, for the wording actions. */
async function currentCampOrMessage(): Promise<{ campId: string; role: string; campName: string } | { message: string }> {
  try {
    const camp = await getCurrentCamp();
    if (!camp) return { message: "Sign in to change this." };
    return camp;
  } catch (err) {
    if (isSetupIncompleteError(err)) return { message: "This camp's database setup is incomplete." };
    throw err;
  }
}

function asDraft(subject: unknown, body: unknown): TemplateText | null {
  if (typeof subject !== "string" || typeof body !== "string") return null;
  if (subject.length > 300 || body.length > 20000) return null;
  return { subject, body };
}

export type PreviewResult = { ok: true; preview: MessagePreview } | { ok: false; message: string };

/** Renders unsaved wording with example people. Nothing is saved or sent. */
export async function previewMessageTemplate(code: unknown, subject: unknown, body: unknown): Promise<PreviewResult> {
  const spec = templateSpec(code);
  const draft = asDraft(subject, body);
  if (!spec || !draft) return { ok: false, message: "That message cannot be previewed." };
  const camp = await currentCampOrMessage();
  if ("message" in camp) return { ok: false, message: camp.message };
  if (!rolesForArea("admin").includes(camp.role as never)) return { ok: false, message: "Your role cannot see camp mail." };

  const supabase = (await createClient()) as any;
  const { data } = await supabase.from("camps").select("name, director_email").eq("id", camp.campId).maybeSingle();
  const preview = previewMessage(spec.code, draft, { campName: data?.name ?? camp.campName, contactEmail: data?.director_email ?? null });
  if (!preview) return { ok: false, message: "That message cannot be previewed." };
  return { ok: true, preview };
}

/** Saves a camp's wording for one automatic message in email_templates (camp_id, code). */
export async function saveMessageTemplate(code: unknown, subject: unknown, body: unknown): Promise<ToggleResult> {
  const spec = templateSpec(code);
  const draft = asDraft(subject, body);
  if (!spec || !draft) return { ok: false, message: "That message cannot be edited here." };
  const problem = templateProblem(spec, draft);
  if (problem) return { ok: false, message: problem };
  const camp = await currentCampOrMessage();
  if ("message" in camp) return { ok: false, message: camp.message };
  if (!rolesForArea("admin").includes(camp.role as never)) return { ok: false, message: "Your role cannot change camp mail." };

  const supabase = (await createClient()) as any;
  const { data, error } = await supabase
    .from("email_templates")
    .upsert(
      {
        camp_id: camp.campId,
        code: spec.code,
        name: spec.name,
        subject: draft.subject.trim(),
        body: draft.body.trim(),
        merge_keys: spec.placeholders.map((p) => p.key),
        updated_at: new Date().toISOString(),
      },
      { onConflict: "camp_id,code" },
    )
    .select("id")
    .maybeSingle();
  if (error) return { ok: false, message: `Nothing was saved. ${error.message}` };
  if (!data) return { ok: false, message: "Nothing was saved. Your account cannot change this camp's mail." };

  revalidatePath("/admin/settings/messages");
  revalidatePath("/admin/mail/templates");
  return { ok: true, message: "Saved. This wording is now live." };
}

/** Sets the days before and after the forms due date for the scheduled documents reminder. Directors only. */
export async function setDocumentReminderSchedule(daysBefore: unknown, daysAfter: unknown): Promise<ToggleResult> {
  const before = normalizeReminderDays(daysBefore);
  const after = normalizeReminderDays(daysAfter);
  const blank = (v: unknown) => v === null || v === undefined || v === "" || v === 0 || v === "0";
  if ((before === null && !blank(daysBefore)) || (after === null && !blank(daysAfter))) {
    return { ok: false, message: `Use a whole number of days from 1 to ${MAX_REMINDER_DAYS}, or leave it blank for off.` };
  }
  const camp = await currentCampOrMessage();
  if ("message" in camp) return { ok: false, message: camp.message };
  if (camp.role !== "director") return { ok: false, message: "Only the camp director can change the reminder schedule." };

  const supabase = (await createClient()) as any;
  const { data, error } = await supabase
    .from("camps")
    .update({ document_reminder_days_before: before, document_reminder_days_after: after })
    .eq("id", camp.campId)
    .select("id")
    .maybeSingle();
  if (error) return { ok: false, message: "Scheduled reminders are not set up in the database yet. Nothing was changed." };
  if (!data) return { ok: false, message: "Nothing was changed. Your account cannot change this camp." };

  revalidatePath("/admin/settings/messages");
  return {
    ok: true,
    message: before === null && after === null ? "Scheduled reminders are off." : "Saved. Reminders will go out on these days.",
  };
}
