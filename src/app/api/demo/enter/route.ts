import { NextResponse } from "next/server";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import { DEMO_EMAIL, isDemoEmail } from "@/lib/demo/constants";
import { safeDemoNext } from "@/lib/demo/enter";

export const dynamic = "force-dynamic";

/**
 * "Open the demo camp": signs the visitor in as the shared read-only demo
 * director, with no password and no sales call.
 *
 * Safe because the demo account is a director of the sample camp only, the
 * middleware refuses every write it attempts, and /api/demo/reset restores the
 * camp nightly. The sign-in link is minted and redeemed here on the server, so
 * no password or token ever reaches the browser.
 *
 * POST only (a button in a form), so crawlers and link prefetchers never open
 * sessions. Someone already signed in to a real camp is not signed out: they
 * go to their own dashboard.
 */
export async function POST(req: Request) {
  const form = await req.formData().catch(() => null);
  const next = safeDemoNext(form?.get("next"));
  const go = (path: string) => NextResponse.redirect(new URL(path, req.url), 303);

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user && !isDemoEmail(user.email)) return go("/admin");
  if (user) return go(next);

  try {
    const admin = createAdminClient();
    const { data, error } = await admin.auth.admin.generateLink({ type: "magiclink", email: DEMO_EMAIL });
    const tokenHash = data?.properties?.hashed_token;
    if (error || !tokenHash) throw error ?? new Error("no token");

    const { error: verifyError } = await supabase.auth.verifyOtp({ type: "magiclink", token_hash: tokenHash });
    if (verifyError) throw verifyError;
  } catch (err) {
    console.error("Demo sign-in failed:", err);
    return go("/demo?demo_error=1");
  }

  return go(next);
}
