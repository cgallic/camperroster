/* eslint-disable @typescript-eslint/no-explicit-any */

import { NextResponse } from "next/server";
import { requireDocumentAccess, badRequest } from "../_guard";
import { prepareInsuranceCard, validateGenericUpload } from "@/lib/insurance";
import { uploadDocumentFile, type DocumentRecord } from "@/lib/documents";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** The document type code that triggers the two-sided insurance card rule. */
const INSURANCE_CODE_PATTERN = /insurance/i;

async function bytesOf(value: FormDataEntryValue | null) {
  if (!value || typeof value === "string") return null;
  return {
    bytes: Buffer.from(await value.arrayBuffer()),
    declaredType: value.type || null,
    filename: value.name || null,
  };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function ensureRecord(
  guard: Extract<Awaited<ReturnType<typeof requireDocumentAccess>>, { ok: true }>,
  input: { documentTypeId: string; personId: string; personKind: string },
): Promise<{ ok: true; recordId: string } | { ok: false; response: NextResponse }> {
  const campId = guard.membership.campId;
  const { documentTypeId, personId, personKind } = input;
  if (!UUID.test(documentTypeId) || !UUID.test(personId) || !["camper", "staff"].includes(personKind)) {
    return { ok: false, response: badRequest("recordId, or documentTypeId + personId + personKind, is required") };
  }
  const { data: type } = await guard.supabase
    .from("document_types")
    .select("id")
    .eq("id", documentTypeId)
    .eq("camp_id", campId)
    .maybeSingle();
  if (!type) return { ok: false, response: NextResponse.json({ error: "No such document type" }, { status: 404 }) };

  const table = personKind === "camper" ? "campers" : "staff_applications";
  const { data: person } = await guard.supabase.from(table).select("id").eq("id", personId).eq("camp_id", campId).maybeSingle();
  if (!person) return { ok: false, response: NextResponse.json({ error: "No such person in this camp" }, { status: 404 }) };

  const column = personKind === "camper" ? "camper_id" : "staff_application_id";
  const { data: existing } = await guard.supabase
    .from("document_records")
    .select("id")
    .eq("camp_id", campId)
    .eq("document_type_id", documentTypeId)
    .eq(column, personId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (existing) return { ok: true, recordId: (existing as any).id };

  const { data: season } = await guard.supabase
    .from("seasons")
    .select("id")
    .eq("camp_id", campId)
    .eq("is_active", true)
    .maybeSingle();
  const { data: inserted, error } = await guard.supabase
    .from("document_records")
    .insert({
      camp_id: campId,
      season_id: (season as any)?.id ?? null,
      document_type_id: documentTypeId,
      camper_id: personKind === "camper" ? personId : null,
      staff_application_id: personKind === "staff" ? personId : null,
      status: "missing",
    })
    .select("id")
    .single();
  if (error || !inserted) {
    return { ok: false, response: NextResponse.json({ error: error?.message ?? "Could not create the record" }, { status: 400 }) };
  }
  return { ok: true, recordId: (inserted as any).id };
}

/**
 * multipart/form-data:
 *   recordId   - the document_records row being filled
 *                (or documentTypeId + personId + personKind=camper|staff to create it)
 *   file       - a single document (any type except insurance)
 *   front,back - the two sides of an insurance card
 *   issuedOn   - optional YYYY-MM-DD; the DB trigger derives expires_on from it
 */
export async function POST(req: Request) {
  const guard = await requireDocumentAccess();
  if (!guard.ok) return guard.response;

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return badRequest("Expected a multipart/form-data upload");
  }

  let recordId = String(form.get("recordId") ?? "");
  if (!recordId) {
    // Staff uploading for someone who has never had a row for this document:
    // create the 'missing' row first, then fill it like any other.
    const created = await ensureRecord(guard, {
      documentTypeId: String(form.get("documentTypeId") ?? ""),
      personId: String(form.get("personId") ?? ""),
      personKind: String(form.get("personKind") ?? ""),
    });
    if (!created.ok) return created.response;
    recordId = created.recordId;
  }

  const issuedOnRaw = form.get("issuedOn");
  const issuedOn = typeof issuedOnRaw === "string" && /^\d{4}-\d{2}-\d{2}$/.test(issuedOnRaw) ? issuedOnRaw : null;

  const { data: record, error } = await guard.supabase
    .from("document_records")
    .select("*, document_types(code, name, requires_upload)")
    .eq("id", recordId)
    .eq("camp_id", guard.membership.campId)
    .maybeSingle();
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  if (!record) return NextResponse.json({ error: "No such document record" }, { status: 404 });

  const type = (record as any).document_types as { code: string; name: string; requires_upload: boolean } | null;
  if (type && !type.requires_upload) {
    return badRequest(`"${type.name}" is not an upload — it is signed, not scanned.`);
  }

  const isInsurance = !!type && INSURANCE_CODE_PATTERN.test(type.code);

  let bytes: Buffer;
  let contentType: string;
  let notes: string[] = [];

  if (isInsurance) {
    const [front, back, pdf] = await Promise.all([
      bytesOf(form.get("front")),
      bytesOf(form.get("back")),
      bytesOf(form.get("file")),
    ]);
    // A single file sent to the insurance slot is only acceptable if it is a PDF
    // the family already assembled; two loose images must be front AND back.
    const prepared = prepareInsuranceCard({ front, back, pdf });
    if (!prepared.ok) {
      // Rejected, not quietly stored. The family gets every problem at once.
      return NextResponse.json(
        { error: "The insurance card upload was rejected", reasons: prepared.errors },
        { status: 422 },
      );
    }
    bytes = prepared.bytes;
    contentType = prepared.contentType;
    notes = prepared.notes;
  } else {
    const file = await bytesOf(form.get("file"));
    if (!file) return badRequest("No file was attached");
    const checked = validateGenericUpload(file.bytes, file.declaredType);
    if (!checked.ok) {
      return NextResponse.json({ error: "That file was rejected", reasons: checked.errors }, { status: 422 });
    }
    bytes = file.bytes;
    contentType = checked.contentType;
  }

  const saved = await uploadDocumentFile(guard.supabase, {
    record: record as DocumentRecord,
    bytes,
    contentType,
    issuedOn,
  });
  if (!saved.ok) return NextResponse.json({ error: saved.error }, { status: 400 });

  // Never echo the object path's signed form or the bytes; just the outcome.
  return NextResponse.json({
    ok: true,
    recordId: saved.record.id,
    status: saved.record.status,
    expiresOn: saved.record.expires_on,
    contentType,
    notes,
  });
}
