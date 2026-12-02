import { createHash, randomBytes } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Per-registration document upload links for families.
 *
 * A family who registered through a public form has no account, so the link
 * is the credential: 32 random bytes, base64url, shown once (success screen
 * and confirmation email). Only its SHA-256 is stored in
 * registration_upload_links, as with registration_invites. A link opens one
 * camper's document checklist at one camp and nothing else.
 *
 * Database helpers take the client as an argument; public callers pass the
 * service-role client and must have resolved the token first.
 */

export const UPLOAD_TOKEN_BYTES = 32;
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

export type UploadLinkClaims = { linkId: string; campId: string; registrationId: string; camperId: string };

export function newUploadToken(): string {
  return randomBytes(UPLOAD_TOKEN_BYTES).toString("base64url");
}

export function hashUploadToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

/** Cheap shape check before any database round-trip. */
export function isWellFormedUploadToken(token: unknown): token is string {
  return typeof token === "string" && TOKEN_PATTERN.test(token);
}

export function uploadLinkPath(token: string): string {
  return `/docs/${encodeURIComponent(token)}`;
}

export function uploadLinkUrl(origin: string, token: string): string {
  return `${origin.replace(/\/+$/, "")}${uploadLinkPath(token)}`;
}

/** Live means not revoked and not past its expiry. */
export function isUploadLinkLive(row: { revoked_at: string | null; expires_at: string }, now: Date = new Date()): boolean {
  if (row.revoked_at) return false;
  const expires = Date.parse(row.expires_at);
  return Number.isFinite(expires) && expires > now.getTime();
}

/** A family can upload to a type that takes a file, unless it is already approved. */
export function familyCanUpload(type: { requires_upload: boolean }, status: string): boolean {
  return type.requires_upload && status !== "approved";
}

export type CreatedUploadLink = { registrationId: string; camperId: string; camperName: string; token: string };

/**
 * One link per registration. Returns the plaintext tokens — the only time they
 * exist — for the caller to put on the success screen and in the email.
 */
export async function createUploadLinks(
  db: SupabaseClient<any>,
  campId: string,
  registrationIds: string[],
): Promise<CreatedUploadLink[]> {
  if (registrationIds.length === 0) return [];
  const { data: regs, error } = await db
    .from("registrations")
    .select("id, camper_id, campers(legal_first_name, preferred_name)")
    .eq("camp_id", campId)
    .in("id", registrationIds);
  if (error || !regs) throw error ?? new Error("Registrations not found");

  const links = (regs as any[]).map((r) => {
    const camper = Array.isArray(r.campers) ? r.campers[0] : r.campers;
    return {
      registrationId: r.id as string,
      camperId: r.camper_id as string,
      camperName: (camper?.preferred_name || camper?.legal_first_name || "Your camper") as string,
      token: newUploadToken(),
    };
  });
  const { error: insertError } = await db.from("registration_upload_links").insert(
    links.map((l) => ({
      camp_id: campId,
      registration_id: l.registrationId,
      camper_id: l.camperId,
      token_sha256: hashUploadToken(l.token),
    })),
  );
  if (insertError) throw insertError;
  // Keep the order the registrations were created in (camper 1, camper 2, ...).
  return registrationIds.map((id) => links.find((l) => l.registrationId === id)).filter((l): l is CreatedUploadLink => Boolean(l));
}

/**
 * The claims a token grants, or null. The registration is read back so a
 * deleted, moved or cancelled registration stops accepting documents even
 * though its link row survives.
 */
export async function resolveUploadLink(db: SupabaseClient<any>, token: unknown, now: Date = new Date()): Promise<UploadLinkClaims | null> {
  if (!isWellFormedUploadToken(token)) return null;
  const { data: link, error } = await db
    .from("registration_upload_links")
    .select("id, camp_id, registration_id, camper_id, revoked_at, expires_at")
    .eq("token_sha256", hashUploadToken(token))
    .maybeSingle();
  if (error || !link || !isUploadLinkLive(link as any, now)) return null;

  const { data: registration } = await db
    .from("registrations")
    .select("id, status")
    .eq("id", (link as any).registration_id)
    .eq("camp_id", (link as any).camp_id)
    .eq("camper_id", (link as any).camper_id)
    .maybeSingle();
  if (!registration || (registration as any).status === "cancelled") return null;

  return {
    linkId: (link as any).id,
    campId: (link as any).camp_id,
    registrationId: (link as any).registration_id,
    camperId: (link as any).camper_id,
  };
}
