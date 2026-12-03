"use client";

import { useState } from "react";
import Link from "next/link";
import { DEMO_EMAIL } from "@/lib/demo/constants";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertTriangle, ArrowRight, Loader2, Lock } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { passwordResetDestination, safeAuthNext } from "@/lib/auth-redirect";

export default function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = safeAuthNext(searchParams.get("next"));
  const reason = searchParams.get("reason");

  // /demo links here with ?demo=1 to fill in the shared demo account's email.
  const [email, setEmail] = useState(searchParams.get("demo") === "1" ? DEMO_EMAIL : "");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resetSent, setResetSent] = useState(false);
  const [sendingReset, setSendingReset] = useState(false);
  const [linkNotice, setLinkNotice] = useState<string | null>(null);
  const [sendingLink, setSendingLink] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json().catch(() => ({ success: false }));

      if (res.ok && data.success) {
        router.refresh();
        router.push(next);
      } else {
        setError(data.error || "Sign-in failed.");
      }
    } catch (err: any) {
      setError(err?.message || "Network error — you were not signed in.");
    } finally {
      setSubmitting(false);
    }
  };

  const requestReset = async () => {
    if (!email) {
      setError("Enter your email address first.");
      return;
    }
    setSendingReset(true);
    setError(null);
    try {
      const supabase = createClient();
      const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(passwordResetDestination(next))}`;
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, { redirectTo });
      if (resetError) throw resetError;
      setResetSent(true);
    } catch (resetError) {
      setError(resetError instanceof Error ? resetError.message : "Could not request a password reset.");
    } finally {
      setSendingReset(false);
    }
  };

  // Parents who registered on a public form never set a password.
  const requestParentLink = async () => {
    if (!email) {
      setError("Enter your email address first.");
      return;
    }
    setSendingLink(true);
    setError(null);
    setLinkNotice(null);
    try {
      const res = await fetch("/api/auth/parent-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) throw new Error(data.error || "We could not send a sign-in link.");
      setLinkNotice(String(data.message));
    } catch (linkError) {
      setError(linkError instanceof Error ? linkError.message : "We could not send a sign-in link.");
    } finally {
      setSendingLink(false);
    }
  };

  return (
    <>
      {reason === "auth_not_configured" && (
        <div className="p-4 rounded-xl bg-amber-50 border-2 border-amber-300 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <b className="text-xs font-black text-amber-900 block">Authentication is not configured</b>
            <span className="text-xs text-amber-800 block">
              This deployment has no Supabase URL or publishable key set, so the staff pages are
              closed rather than left open. Set NEXT_PUBLIC_SUPABASE_URL and
              NEXT_PUBLIC_SUPABASE_ANON_KEY.
            </span>
          </div>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-3xl p-6 sm:p-10 border-2 border-stone-200 shadow-xl space-y-5"
      >
        <div className="space-y-1.5">
          <label htmlFor="email" className="text-xs sm:text-sm font-bold text-stone-800">
            Email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            required
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full p-3.5 rounded-xl border-2 border-stone-200 text-stone-900 text-base focus:border-forest-800 focus:outline-none"
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-3">
            <label htmlFor="password" className="text-xs sm:text-sm font-bold text-stone-800">Password</label>
            <button type="button" onClick={requestReset} disabled={sendingReset} className="text-xs font-bold text-forest-900 underline disabled:opacity-50">
              {sendingReset ? "Sending…" : "Forgot password?"}
            </button>
          </div>
          <input
            id="password"
            name="password"
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full p-3.5 rounded-xl border-2 border-stone-200 text-stone-900 text-base focus:border-forest-800 focus:outline-none"
          />
        </div>

        {error && (
          <div className="p-4 rounded-xl bg-red-50 border-2 border-red-200 flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" />
            <span className="text-xs text-red-800">{error}</span>
          </div>
        )}

        {resetSent && <div className="p-4 rounded-xl bg-emerald-50 border-2 border-emerald-200 text-xs font-semibold text-emerald-900">If an account exists for {email}, we just emailed you a link to reset your password. Check your spam folder if it isn't in your inbox.</div>}

        <button
          type="submit"
          disabled={submitting}
          className="w-full py-4 rounded-xl bg-forest-900 hover:bg-forest-950 text-white font-black text-sm flex items-center justify-center gap-2 shadow-lg cursor-pointer active:scale-98 disabled:opacity-50"
        >
          {submitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Signing in...</span>
            </>
          ) : (
            <>
              <Lock className="w-4 h-4" />
              <span>Sign in</span>
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </button>

        {linkNotice && <div role="status" className="p-4 rounded-xl bg-emerald-50 border-2 border-emerald-200 text-xs font-semibold text-emerald-900">{linkNotice} Check your spam folder if it isn&apos;t in your inbox.</div>}

        <div className="rounded-xl border-2 border-stone-200 p-4 space-y-2">
          <p className="text-xs text-stone-700">
            <b className="text-stone-900">Parents:</b> registered online and never set a password? Enter your email above and we will email you a link to sign in.
          </p>
          <button
            type="button"
            onClick={requestParentLink}
            disabled={sendingLink}
            className="w-full py-3 rounded-xl border-2 border-forest-900 text-forest-900 font-bold text-sm disabled:opacity-50"
          >
            {sendingLink ? "Sending..." : "Email me a sign-in link"}
          </button>
        </div>

        <p className="text-center text-xs text-stone-500">
          No account yet?{" "}
          <Link href="/signup" className="font-bold text-forest-900 underline">
            Create your camp
          </Link>
        </p>
      </form>
    </>
  );
}
