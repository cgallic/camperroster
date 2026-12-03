import { NextResponse } from "next/server";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import { isValidEmail } from "@/lib/formContracts";

/**
 * Emails a one-time sign-in link to a parent who registered on a public form
 * and never set a password. Only an address already on file as a guardian gets
 * a link, and the answer is the same either way so this cannot be used to
 * find out which families are registered. The link proves the parent owns the
 * address; /portal then matches guardian rows by that email.
 */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { email?: unknown } | null;
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!email || !isValidEmail(email)) {
    return NextResponse.json({ ok: false, error: "That email address does not look valid." }, { status: 400 });
  }

  const sent = NextResponse.json({
    ok: true,
    message: `If ${email} is on file with a camp, we just emailed a sign-in link to it. The link works once.`,
  });

  const escaped = email.replace(/[%_\\]/g, "\\$&");
  const { data: guardian, error: lookupError } = await createAdminClient()
    .from("guardians")
    .select("id")
    .ilike("email", escaped)
    .limit(1)
    .maybeSingle();
  if (lookupError) {
    console.error("Parent sign-in link: guardian lookup failed:", lookupError.message);
    return sent;
  }
  if (!guardian) return sent;

  const origin = new URL(req.url).origin;
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: {
      shouldCreateUser: true,
      emailRedirectTo: `${origin}/auth/callback?next=${encodeURIComponent("/portal")}`,
    },
  });
  if (error) {
    console.error("Parent sign-in link could not be sent:", error.message);
    return NextResponse.json({ ok: false, error: "We could not send a sign-in link just now. Try again in a minute." }, { status: 503 });
  }
  return sent;
}
