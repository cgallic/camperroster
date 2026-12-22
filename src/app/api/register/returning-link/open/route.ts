import { NextResponse } from "next/server";
import { normalizeSlug } from "@/lib/formContracts";
import {
  RETURNING_SESSION_COOKIE,
  RETURNING_SESSION_TTL_SECONDS,
  issueReturningSession,
  verifyReturningLinkToken,
} from "@/lib/returning-prefill";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * The emailed link lands here. A good link becomes a short session cookie and
 * the family goes to the returning form, which then opens filled in. The token
 * leaves the address bar straight away.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const camp = normalizeSlug(url.searchParams.get("camp") ?? "");
  const invite = url.searchParams.get("invite");
  const target = new URLSearchParams({ camp });
  if (invite && /^[A-Za-z0-9_-]{8,200}$/.test(invite)) target.set("token", invite);

  const claims = verifyReturningLinkToken(url.searchParams.get("t"));
  const session = claims ? issueReturningSession(claims) : null;
  if (!session) target.set("link", "expired");

  const response = NextResponse.redirect(new URL(`/register/returning_family?${target.toString()}`, request.url), 303);
  response.headers.set("Cache-Control", "no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  if (session) {
    response.cookies.set(RETURNING_SESSION_COOKIE, session, {
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      path: "/",
      maxAge: RETURNING_SESSION_TTL_SECONDS,
    });
  }
  return response;
}
