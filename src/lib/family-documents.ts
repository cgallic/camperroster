/* eslint-disable @typescript-eslint/no-explicit-any */

/**
 * What the family upload page (/docs/[token]) may show and do. Server-only:
 * callers pass the service-role client after `resolveUploadLink` accepted the
 * token, and every read here is pinned to the claims' camp and camper, so a
 * link can never reach another family's records.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { outstandingDocuments, statusLabel, uploadDocumentFile, type DocumentRecord, type DocumentStatus } from "./documents";
import { prepareInsuranceCard, validateGenericUpload } from "./insurance";
import { familyCanUpload, type UploadLinkClaims } from "./upload-links";

/** Same rule as the staff upload route: insurance cards need both sides. */
export const INSURANCE_CODE_PATTERN = /insurance/i;

export type FamilyChecklistItem = {
  typeId: string;
  name: string;
  description: string | null;
  required: boolean;
  status: DocumentStatus;
  statusLabel: string;
  canUpload: boolean;
  isInsurance: boolean;
  rejectionReason: string | null;
};

export type FamilyChecklist = { campName: string; camperName: string; items: FamilyChecklistItem[] };

export async function loadFamilyChecklist(db: SupabaseClient<any>, claims: UploadLinkClaims): Promise<FamilyChecklist> {
  const [{ data: camp }, { data: camper }, owed] = await Promise.all([
    db.from("camps").select("name").eq("id", claims.campId).maybeSingle(),
    db.from("campers").select("legal_first_name, preferred_name").eq("id", claims.camperId).eq("camp_id", claims.campId).maybeSingle(),
    outstandingDocuments(db, claims.campId, "camper", { kind: "camper", camperId: claims.camperId }),
  ]);
  return {
    campName: (camp as any)?.name ?? "Camp",
    // First name only: the page is reachable by anyone holding the link.
    camperName: (camper as any)?.preferred_name || (camper as any)?.legal_first_name || "your camper",
    items: owed.map((o) => ({
      typeId: o.type.id,
      name: o.type.name,
      description: o.type.description,
      required: o.type.is_required,
      status: o.status,
      statusLabel: statusLabel(o.status),
      canUpload: familyCanUpload(o.type, o.status),
      isInsurance: INSURANCE_CODE_PATTERN.test(o.type.code),
      rejectionReason: o.status === "rejected" ? o.record?.rejection_reason ?? null : null,
    })),
  };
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

  const { data: existing } = await db
    .from("document_records")
    .select("*")
    .eq("camp_id", claims.campId)
    .eq("camper_id", claims.camperId)
    .eq("document_type_id", documentTypeId)
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();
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
    const { data: season } = await db.from("seasons").select("id").eq("camp_id", claims.campId).eq("is_active", true).limit(1).maybeSingle();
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
