/* eslint-disable @typescript-eslint/no-explicit-any */

/**
 * What the family upload page (/docs/[token]) may show and do. Server-only:
 * callers pass the service-role client after `resolveUploadLink` accepted the
 * token, and every read here is pinned to the claims' camp and camper, so a
 * link can never reach another family's records.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { statusLabel, uploadDocumentFile, type DocumentRecord, type DocumentStatus, type DocumentType } from "./documents";
import { carryOverOffers, isRequiredFor, isThisSeason } from "./document-carry-over";
import { hasCamperConditions, loadCamperAnswers, loadSeasonYears } from "./document-carry-over-server";
import { camperIdentityKey, emailKey } from "./returning";
import { prepareInsuranceCard, validateGenericUpload } from "./insurance";
import { familyCanUpload, type UploadLinkClaims } from "./upload-links";

/** Same rule as the staff upload route: insurance cards need both sides. */
export const INSURANCE_CODE_PATTERN = /insurance/i;

export type FamilyChecklistItem = {
  typeId: string;
  name: string;
  description: string | null;
  required: boolean;
  /** Required by the camp, but this camper's form answers mean it is not needed. */
  waived: boolean;
  status: DocumentStatus;
  statusLabel: string;
  canUpload: boolean;
  isInsurance: boolean;
  rejectionReason: string | null;
  /** Last year's file, which the family can keep for this season or replace. */
  onFile: { year: number | null; uploadedOn: string | null } | null;
};

export type FamilyChecklist = { campName: string; camperName: string; items: FamilyChecklistItem[] };

type CamperFiles = {
  seasonId: string | null;
  types: DocumentType[];
  /** This camper's records for the active season (or with no season). */
  current: DocumentRecord[];
  /** Per type, the earlier season's approved file the family may keep. */
  offers: Map<string, DocumentRecord>;
};

/**
 * The camper's document types and records, split into this season and what is
 * on file from an earlier one. A returning camper is usually the same camper
 * row (intake matches the parent email, then name and birth date); an older
 * duplicate row for the same child, under a guardian with the same email in
 * this camp, counts as on file too.
 */
async function loadCamperFiles(db: SupabaseClient<any>, claims: UploadLinkClaims): Promise<CamperFiles> {
  const [{ data: season }, { data: types }, { data: records }, { data: camper }] = await Promise.all([
    db.from("seasons").select("id").eq("camp_id", claims.campId).eq("is_active", true).limit(1).maybeSingle(),
    db.from("document_types").select("*").eq("camp_id", claims.campId).eq("applies_to", "camper").order("display_order", { ascending: true }),
    db.from("document_records").select("*").eq("camp_id", claims.campId).eq("camper_id", claims.camperId),
    db
      .from("campers")
      .select("legal_first_name, legal_last_name, birth_date, guardians(email)")
      .eq("id", claims.camperId)
      .eq("camp_id", claims.campId)
      .maybeSingle(),
  ]);
  const seasonId: string | null = (season as any)?.id ?? null;
  const own = (records ?? []) as DocumentRecord[];

  let others: DocumentRecord[] = [];
  const guardian = Array.isArray((camper as any)?.guardians) ? (camper as any).guardians[0] : (camper as any)?.guardians;
  const email = emailKey(guardian?.email);
  const identity = camperIdentityKey((camper as any)?.legal_first_name, (camper as any)?.legal_last_name, (camper as any)?.birth_date);
  if (seasonId && email && identity) {
    const { data: guardians } = await db.from("guardians").select("id, email").eq("camp_id", claims.campId).ilike("email", email);
    const guardianIds = ((guardians ?? []) as any[]).filter((g) => emailKey(g.email) === email).map((g) => g.id);
    const { data: sameChild } = guardianIds.length
      ? await db.from("campers").select("id, legal_first_name, legal_last_name, birth_date").eq("camp_id", claims.campId).in("guardian_id", guardianIds)
      : { data: [] };
    const otherIds = ((sameChild ?? []) as any[])
      .filter((c) => c.id !== claims.camperId && camperIdentityKey(c.legal_first_name, c.legal_last_name, c.birth_date) === identity)
      .map((c) => c.id);
    if (otherIds.length) {
      const { data } = await db.from("document_records").select("*").eq("camp_id", claims.campId).in("camper_id", otherIds);
      others = (data ?? []) as DocumentRecord[];
    }
  }

  const current = own.filter((r) => isThisSeason(r, seasonId));
  const offers = carryOverOffers([...own, ...others], seasonId);
  // Another row's file is offered only while this camper has nothing this season.
  for (const typeId of [...offers.keys()]) if (current.some((r) => r.document_type_id === typeId)) offers.delete(typeId);
  return { seasonId, types: (types ?? []) as DocumentType[], current, offers };
}

function latestByType(records: DocumentRecord[]): Map<string, DocumentRecord> {
  const byType = new Map<string, DocumentRecord>();
  for (const r of records) {
    const existing = byType.get(r.document_type_id);
    if (!existing || (r.updated_at ?? "") > (existing.updated_at ?? "")) byType.set(r.document_type_id, r);
  }
  return byType;
}

export async function loadFamilyChecklist(db: SupabaseClient<any>, claims: UploadLinkClaims): Promise<FamilyChecklist> {
  const [{ data: camp }, { data: camper }, files, years] = await Promise.all([
    db.from("camps").select("name").eq("id", claims.campId).maybeSingle(),
    db.from("campers").select("legal_first_name, preferred_name").eq("id", claims.camperId).eq("camp_id", claims.campId).maybeSingle(),
    loadCamperFiles(db, claims),
    loadSeasonYears(db, claims.campId),
  ]);
  const answers = hasCamperConditions(files.types)
    ? (await loadCamperAnswers(db, claims.campId, [claims.camperId])).get(claims.camperId) ?? null
    : null;
  const byType = latestByType(files.current);

  return {
    campName: (camp as any)?.name ?? "Camp",
    // First name only: the page is reachable by anyone holding the link.
    camperName: (camper as any)?.preferred_name || (camper as any)?.legal_first_name || "your camper",
    items: files.types.map((type) => {
      const record = byType.get(type.id) ?? null;
      const status: DocumentStatus = record?.status ?? "missing";
      const offer = type.requires_upload ? files.offers.get(type.id) : undefined;
      return {
        typeId: type.id,
        name: type.name,
        description: type.description,
        required: isRequiredFor(type, answers),
        waived: type.is_required && !isRequiredFor(type, answers),
        status,
        statusLabel: statusLabel(status),
        canUpload: familyCanUpload(type, status),
        isInsurance: INSURANCE_CODE_PATTERN.test(type.code),
        rejectionReason: status === "rejected" ? record?.rejection_reason ?? null : null,
        onFile: offer
          ? {
              year: offer.season_id ? years.get(offer.season_id) ?? null : null,
              uploadedOn: (offer.updated_at ?? "").slice(0, 10) || null,
            }
          : null,
      };
    }),
  };
}

/**
 * "Still valid, keep it": a new record for this season pointing at last
 * year's file, marked as carried over so staff see where it came from. It
 * lands as submitted, so the office still looks before it counts.
 */
export async function keepCarriedOverFile(
  db: SupabaseClient<any>,
  claims: UploadLinkClaims,
  documentTypeId: string,
): Promise<FamilyUploadResult> {
  const files = await loadCamperFiles(db, claims);
  const source = files.offers.get(documentTypeId);
  if (!files.seasonId || !source) return { ok: false, status: 409, error: "There is no file from last year to keep for this one." };

  const { data, error } = await db
    .from("document_records")
    .insert({
      camp_id: claims.campId,
      season_id: files.seasonId,
      document_type_id: documentTypeId,
      camper_id: claims.camperId,
      staff_application_id: null,
      status: "submitted",
      file_path: source.file_path,
      file_content_type: source.file_content_type,
      issued_on: source.issued_on,
      expires_on: source.expires_on,
      carried_over_from: source.id,
    })
    .select("status")
    .single();
  if (error || !data) {
    // Before the carry-over migration is applied the column does not exist.
    const notReady = /carried_over_from/.test(error?.message ?? "");
    return {
      ok: false,
      status: notReady ? 503 : 500,
      error: notReady ? "Keeping last year's file is not turned on yet. Please upload a new one." : "Could not keep that file. Please try again.",
    };
  }
  await db.from("registration_upload_links").update({ last_used_at: new Date().toISOString() }).eq("id", claims.linkId);
  return { ok: true, status: (data as any).status as DocumentStatus };
}

type FileInput = { bytes: Buffer; declaredType: string | null; filename: string | null } | null;

export type FamilyUploadResult =
  | { ok: true; status: DocumentStatus }
  | { ok: false; status: number; error: string; reasons?: string[] };

/**
 * Files one document for the link's camper. The record lands as 'submitted'
 * (awaiting review) through the same helper the staff upload uses.
 */
export async function saveFamilyUpload(
  db: SupabaseClient<any>,
  claims: UploadLinkClaims,
  documentTypeId: string,
  files: { file: FileInput; front: FileInput; back: FileInput },
): Promise<FamilyUploadResult> {
  const { data: type } = await db
    .from("document_types")
    .select("id, code, name, requires_upload, applies_to")
    .eq("id", documentTypeId)
    .eq("camp_id", claims.campId)
    .eq("applies_to", "camper")
    .maybeSingle();
  if (!type) return { ok: false, status: 404, error: "That document is not on this camper's list." };
  if (!(type as any).requires_upload) return { ok: false, status: 400, error: `"${(type as any).name}" is signed, not uploaded.` };

  const [{ data: season }, { data: records }] = await Promise.all([
    db.from("seasons").select("id").eq("camp_id", claims.campId).eq("is_active", true).limit(1).maybeSingle(),
    db
      .from("document_records")
      .select("*")
      .eq("camp_id", claims.campId)
      .eq("camper_id", claims.camperId)
      .eq("document_type_id", documentTypeId)
      .order("updated_at", { ascending: false }),
  ]);
  // Last season's record stays as it was; a new upload starts this season's.
  const existing = ((records ?? []) as DocumentRecord[]).find((r) => isThisSeason(r, (season as any)?.id ?? null)) ?? null;
  if (existing && !familyCanUpload(type as any, (existing as any).status)) {
    return { ok: false, status: 409, error: "The camp has already approved this document." };
  }

  let bytes: Buffer;
  let contentType: string;
  if (INSURANCE_CODE_PATTERN.test((type as any).code)) {
    const prepared = prepareInsuranceCard({ front: files.front, back: files.back, pdf: files.file });
    if (!prepared.ok) return { ok: false, status: 422, error: "The insurance card upload was rejected.", reasons: prepared.errors };
    bytes = prepared.bytes;
    contentType = prepared.contentType;
  } else {
    if (!files.file) return { ok: false, status: 400, error: "No file was attached." };
    const checked = validateGenericUpload(files.file.bytes, files.file.declaredType);
    if (!checked.ok) return { ok: false, status: 422, error: "That file was rejected.", reasons: checked.errors };
    bytes = files.file.bytes;
    contentType = checked.contentType;
  }

  let record = existing as DocumentRecord | null;
  if (!record) {
    const created = await db
      .from("document_records")
      .insert({
        camp_id: claims.campId,
        season_id: (season as any)?.id ?? null,
        document_type_id: documentTypeId,
        camper_id: claims.camperId,
        staff_application_id: null,
        status: "missing",
      })
      .select("*")
      .single();
    if (created.error || !created.data) return { ok: false, status: 500, error: "Could not prepare the document record." };
    record = created.data as DocumentRecord;
  }

  const saved = await uploadDocumentFile(db, { record, bytes, contentType });
  if (!saved.ok) return { ok: false, status: 500, error: "The file could not be stored. Please try again." };

  await db.from("registration_upload_links").update({ last_used_at: new Date().toISOString() }).eq("id", claims.linkId);
  return { ok: true, status: saved.record.status };
}
