/* eslint-disable @typescript-eslint/no-explicit-any */
import { seedTemplates } from "./email.ts";
import { setUpStarterCamp, type StarterResult } from "./starter-camp.ts";

/**
 * The ready-made setup plus the standard email wording, for a camp that was
 * just created. Best effort by design: a failure is logged and reported, and
 * never undoes the camp itself (the director can still set it up by hand, or
 * press "Use the ready-made setup" in Camp settings).
 */
export async function applyStarterSetup(db: any, campId: string): Promise<{ starter: StarterResult | null; templates: string[]; error: string | null }> {
  let starter: StarterResult | null = null;
  let templates: string[] = [];
  const errors: string[] = [];
  try {
    starter = await setUpStarterCamp(db, campId);
    if (starter.status === "created" && starter.warnings.length) console.error("Starter setup warnings:", campId, starter.warnings);
  } catch (err) {
    errors.push(`setup: ${(err as Error).message}`);
  }
  try {
    templates = (await seedTemplates(db, campId)).inserted;
  } catch (err) {
    errors.push(`email wording: ${(err as Error).message}`);
  }
  if (errors.length) console.error("Starter setup failed for camp", campId, errors);
  return { starter, templates, error: errors.length ? errors.join("; ") : null };
}
