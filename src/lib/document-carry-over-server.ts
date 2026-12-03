/* eslint-disable @typescript-eslint/no-explicit-any */

/**
 * Reads behind document-carry-over.ts. Every query is pinned to one camp; the
 * caller decides which client (session or service) runs it.
 */

import { answersForCamper, type SubmissionForCampers } from "./custom-reports";
import { normalizeRequiredWhen } from "./document-carry-over";
import type { FormAnswers } from "./forms";

type Db = { from: (table: string) => any };

/** True when any camper document type has a "required only when" condition. */
export function hasCamperConditions(types: { applies_to: string; required_when?: unknown }[]): boolean {
  return types.some((t) => t.applies_to === "camper" && normalizeRequiredWhen(t.required_when));
}

/**
 * Each camper's form answers: household questions plus their own copy of the
 * repeated camper block, newest submission winning (the same reading custom
 * reports use). Campers with no submission are left out.
 */
export async function loadCamperAnswers(db: Db, campId: string, camperIds: string[]): Promise<Map<string, FormAnswers>> {
  const out = new Map<string, FormAnswers>();
  const ids = [...new Set(camperIds)].filter(Boolean);
  if (ids.length === 0) return out;

  const { data: registrations } = await db
    .from("registrations")
    .select("id, camper_id, created_at, campers(family_id, legal_first_name, legal_last_name, birth_date)")
    .eq("camp_id", campId)
    .in("camper_id", ids);
  const regs = ((registrations ?? []) as any[]).map((r) => ({ ...r, camper: Array.isArray(r.campers) ? r.campers[0] : r.campers }));
  if (regs.length === 0) return out;

  const familyByReg = new Map<string, string | null>(regs.map((r) => [r.id, r.camper?.family_id ?? null]));
  const familyIds = [...new Set(regs.map((r) => r.camper?.family_id).filter(Boolean))] as string[];

  // Household sheets link to the first camper's registration, so a sibling's
  // sheet is found through the family's other registrations.
  const { data: siblingRegs } = familyIds.length
    ? await db.from("registrations").select("id, campers!inner(family_id)").eq("camp_id", campId).in("campers.family_id", familyIds)
    : { data: [] };
  for (const r of (siblingRegs ?? []) as any[]) {
    const camper = Array.isArray(r.campers) ? r.campers[0] : r.campers;
    if (!familyByReg.has(r.id)) familyByReg.set(r.id, camper?.family_id ?? null);
  }

  const { data: submissions } = await db
    .from("form_submissions")
    .select("registration_id, answers, submitted_at")
    .eq("camp_id", campId)
    .in("registration_id", [...familyByReg.keys()]);
  const sheets: SubmissionForCampers[] = ((submissions ?? []) as any[]).map((s) => ({
    registrationId: s.registration_id ?? null,
    familyId: s.registration_id ? familyByReg.get(s.registration_id) ?? null : null,
    answers: (s.answers && typeof s.answers === "object" ? s.answers : {}) as FormAnswers,
    submittedAt: s.submitted_at ?? null,
  }));
  if (sheets.length === 0) return out;

  // The newest registration stands for the camper.
  const latest = new Map<string, any>();
  for (const r of regs) {
    const current = latest.get(r.camper_id);
    if (!current || String(r.created_at ?? "") > String(current.created_at ?? "")) latest.set(r.camper_id, r);
  }
  for (const [camperId, r] of latest) {
    const answers = answersForCamper(sheets, {
      registrationId: r.id,
      familyId: r.camper?.family_id ?? null,
      firstName: r.camper?.legal_first_name ?? "",
      lastName: r.camper?.legal_last_name ?? "",
      birthDate: r.camper?.birth_date ?? null,
    });
    if (Object.keys(answers).length) out.set(camperId, answers);
  }
  return out;
}

/** Season id to its year, for the "carried over from 2026" label. */
export async function loadSeasonYears(db: Db, campId: string): Promise<Map<string, number>> {
  const { data } = await db.from("seasons").select("id, year").eq("camp_id", campId);
  return new Map(((data ?? []) as any[]).filter((s) => s.year).map((s) => [s.id, Number(s.year)]));
}
