import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { resolveUploadLink } from "@/lib/upload-links";
import { keepCarriedOverFile, loadFamilyChecklist, saveFamilyUpload } from "@/lib/family-documents";
import { MAX_FILE_BYTES } from "@/lib/insurance";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PRIVATE = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" };

async function fileBytes(value: FormDataEntryValue | null) {
  if (!value || typeof value === "string") return null;
  return { bytes: Buffer.from(await value.arrayBuffer()), declaredType: value.type || null, filename: value.name || null };
}

/**
 * Family document upload by private link. The token is the only credential,
 * so it is resolved on every request and everything below is pinned to the
 * one camper it names. Runs on the service client because the family has no
 * session; storage and record writes go through the same helpers (and the
 * same file checks) as the staff upload route.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const db = createAdminClient();
  const claims = await resolveUploadLink(db, token);
  if (!claims) return NextResponse.json({ error: "This upload link is invalid or has expired." }, { status: 404, headers: PRIVATE });
  const checklist = await loadFamilyChecklist(db, claims);
  return NextResponse.json({ ok: true, ...checklist }, { headers: PRIVATE });
}

export async function POST(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  // Two image sides plus slack for the multipart envelope; refuse anything larger before reading it.
  const declared = Number(req.headers.get("content-length") ?? 0);
  if (declared > MAX_FILE_BYTES * 2 + 1024 * 1024) {
    return NextResponse.json({ error: "That upload is too large." }, { status: 413, headers: PRIVATE });
  }

  const db = createAdminClient();
  const claims = await resolveUploadLink(db, token);
  if (!claims) return NextResponse.json({ error: "This upload link is invalid or has expired." }, { status: 404, headers: PRIVATE });

  const form = await req.formData().catch(() => null);
  if (!form) return NextResponse.json({ error: "Expected a document upload." }, { status: 400, headers: PRIVATE });
  const documentTypeId = String(form.get("documentTypeId") ?? "");
  if (!documentTypeId) return NextResponse.json({ error: "Choose which document this is." }, { status: 400, headers: PRIVATE });

  // "Still valid, keep it" on last year's file: no upload, a new record for this season.
  const result =
    form.get("keep") === "1"
      ? await keepCarriedOverFile(db, claims, documentTypeId)
      : await saveFamilyUpload(db, claims, documentTypeId, {
          file: await fileBytes(form.get("file")),
          front: await fileBytes(form.get("front")),
          back: await fileBytes(form.get("back")),
        });
  if (!result.ok) {
    return NextResponse.json({ error: result.error, reasons: result.reasons }, { status: result.status, headers: PRIVATE });
  }
  return NextResponse.json({ ok: true, status: result.status }, { headers: PRIVATE });
}
