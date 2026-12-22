/* eslint-disable @typescript-eslint/no-explicit-any */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { FormAnswers } from "./forms.ts";
import { importedAnswers, normalizeEmail, type FamilyOnFile, type ReturningClaims } from "./returning-prefill.ts";

type Db = SupabaseClient<any>;

/**
 * The parent on file with this email at this camp, chosen the same way the
 * family intake matches a returning household: one with a family first, then
 * the oldest. Only a parent attached to a household can be filled in.
 */
export async function findReturningGuardian(db: Db, campId: string, email: string) {
  const wanted = normalizeEmail(email);
  if (!wanted) return null;
  const { data } = await db
    .from("guardians")
    .select("id, family_id, first_name, email, created_at")
    .eq("camp_id", campId)
    .ilike("email", wanted.replace(/[\\%_]/g, (c) => `\\${c}`))
    .not("family_id", "is", null)
    .order("created_at", { ascending: true, nullsFirst: false })
    .limit(5);
  const row = ((data as any[]) ?? []).find((g) => normalizeEmail(g.email) === wanted);
  return row ? { id: row.id as string, familyId: row.family_id as string, firstName: (row.first_name as string | null) ?? null, email: wanted } : null;
}

/**
 * Everything the returning form can be started with, for a household the
 * caller has already verified (signed session for this camp). Every query is
 * scoped to the camp and the household.
 */
export async function loadFamilyOnFile(db: Db, claims: ReturningClaims): Promise<FamilyOnFile | null> {
  const { campId, familyId, guardianId } = claims;
  const [{ data: guardian }, { data: family }, { data: campers }] = await Promise.all([
    db
      .from("guardians")
      .select("id, first_name, last_name, email, phone, address_line1, city, state, zip")
      .eq("camp_id", campId)
      .eq("family_id", familyId)
      .eq("id", guardianId)
      .maybeSingle(),
    db.from("families").select("address_line1, city, state, zip").eq("camp_id", campId).eq("id", familyId).maybeSingle(),
    db
      .from("campers")
      .select("id, legal_first_name, legal_last_name, gender, birth_date")
      .eq("camp_id", campId)
      .eq("family_id", familyId),
  ]);
  if (!guardian) return null;
  // The session was issued for this email; a parent whose address changed since must ask again.
  if (normalizeEmail((guardian as any).email) !== normalizeEmail(claims.email)) return null;

  const camperRows = (campers as any[]) ?? [];
  const g = guardian as any;
  const f = (family as any) ?? {};

  return {
    guardian: {
      first_name: g.first_name ?? null,
      last_name: g.last_name ?? null,
      email: normalizeEmail(g.email),
      phone: g.phone ?? null,
      street: g.address_line1 ?? f.address_line1 ?? null,
      city: g.city ?? f.city ?? null,
      state: g.state ?? f.state ?? null,
      zip: g.zip ?? f.zip ?? null,
    },
    campers: camperRows.map((c) => ({
      first_name: c.legal_first_name ?? "",
      last_name: c.legal_last_name ?? "",
      gender: c.gender ?? null,
      birth_date: c.birth_date ?? null,
    })),
    lastAnswers: await loadLastAnswers(db, campId, camperRows.map((c) => c.id as string)),
    imported: await loadImportedAnswers(db, campId, camperRows, claims.email),
  };
}

/** The household's newest family-form answer sheet, found through its children's registrations. */
async function loadLastAnswers(db: Db, campId: string, camperIds: string[]): Promise<FormAnswers | null> {
  if (camperIds.length === 0) return null;
  const { data: regs } = await db.from("registrations").select("id").eq("camp_id", campId).in("camper_id", camperIds);
  const regIds = ((regs as any[]) ?? []).map((r) => r.id as string);
  if (regIds.length === 0) return null;
  const { data: sheet } = await db
    .from("form_submissions")
    .select("answers, submitted_at")
    .eq("camp_id", campId)
    .in("registration_id", regIds)
    .order("submitted_at", { ascending: false, nullsFirst: false })
    .limit(1)
    .maybeSingle();
  const answers = (sheet as any)?.answers;
  return answers && typeof answers === "object" && !Array.isArray(answers) ? (answers as FormAnswers) : null;
}

/**
 * Household answers from the newest imported registration workbook row for
 * one of these children. The row must name this parent's email, so a child
 * with a common name never pulls in another family's contacts.
 */
async function loadImportedAnswers(db: Db, campId: string, campers: any[], email: string): Promise<Record<string, string> | null> {
  const lastNames = [...new Set(campers.map((c) => String(c.legal_last_name ?? "").trim()).filter(Boolean))];
  if (lastNames.length === 0) return null;
  const { data } = await db
    .from("camp_registration_imports")
    .select("season_year, first_name, last_name, source_data")
    .eq("camp_id", campId)
    .eq("participant_type", "camper")
    .in("last_name", lastNames)
    .order("season_year", { ascending: false })
    .limit(50);
  const names = new Set(campers.map((c) => `${String(c.legal_first_name ?? "").trim().toLowerCase()}|${String(c.legal_last_name ?? "").trim().toLowerCase()}`));
  const wanted = normalizeEmail(email);
  const row = ((data as any[]) ?? []).find((r) => {
    if (!names.has(`${String(r.first_name ?? "").trim().toLowerCase()}|${String(r.last_name ?? "").trim().toLowerCase()}`)) return false;
    const s = r.source_data ?? {};
    return [s["Parent Email"], s["Billing Email"], s["Second Parent Email"]].some((e) => normalizeEmail(e) === wanted);
  });
  if (!row) return null;
  const answers = importedAnswers(row.source_data);
  return Object.keys(answers).length ? answers : null;
}
