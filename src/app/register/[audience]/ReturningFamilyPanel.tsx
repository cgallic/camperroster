"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Mail } from "lucide-react";
import { track } from "@/lib/track";

/**
 * Top of the returning-family form. Before sign-in: "get my answers from last
 * year" (an emailed link). After: who it is filled in for, and a way out.
 */
export default function ReturningFamilyPanel({
  campSlug,
  invite,
  filled,
  firstName,
  linkExpired,
}: {
  campSlug: string;
  invite: string | null;
  /** Questions filled in from last year; 0 means not signed in (or nothing on file). */
  filled: number;
  firstName: string | null;
  linkExpired: boolean;
}) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);
  const [clearing, setClearing] = useState(false);

  if (filled > 0) {
    const clear = async () => {
      setClearing(true);
      await fetch("/api/register/returning-link", { method: "DELETE" }).catch(() => null);
      track("returning_prefill_cleared", {});
      router.refresh();
    };
    return (
      <div className="mt-4 rounded-2xl border-2 border-emerald-300 bg-emerald-50 px-4 py-4 sm:px-5 text-sm text-stone-800 space-y-2">
        <p className="flex items-start gap-2 font-bold text-stone-900">
          <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-700" />
          {firstName ? `Welcome back, ${firstName}.` : "Welcome back."} We filled in {filled} answers from last year.
        </p>
        <p>
          Check each step and change anything that&apos;s new. This year&apos;s grade, age, waivers and signature are left
          for you to fill in.
        </p>
        <button type="button" onClick={clear} disabled={clearing} className="font-bold text-forest-800 underline hover:text-forest-900 disabled:opacity-50">
          {clearing ? "Clearing…" : `Not ${firstName ?? "you"}? Clear these answers`}
        </button>
      </div>
    );
  }

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setState("sending");
    try {
      const res = await fetch("/api/register/returning-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ camp: campSlug, email, invite }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(body?.error ?? "That did not go through. Please try again.");
        setState("idle");
        return;
      }
      track("returning_link_requested", {});
      setState("sent");
    } catch {
      setError("Network trouble. Please try again.");
      setState("idle");
    }
  };

  return (
    <div className="mt-4 rounded-2xl border-2 border-forest-200 bg-forest-50 px-4 py-4 sm:px-5 space-y-3">
      {linkExpired && (
        <p className="text-sm font-semibold text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
          That link has expired. Send yourself a new one below.
        </p>
      )}
      {state === "sent" ? (
        <div className="text-sm text-stone-800 space-y-1" role="status">
          <p className="flex items-center gap-2 font-bold text-stone-900">
            <Mail className="w-5 h-5 text-forest-800" /> Check your email
          </p>
          <p>
            If <span className="font-semibold">{email}</span> is the email we have from last year, a link is on its way. Open it on
            this phone or computer within 30 minutes and the form opens with your answers filled in.
          </p>
          <button type="button" onClick={() => setState("idle")} className="font-bold text-forest-800 underline hover:text-forest-900">
            Use a different email
          </button>
        </div>
      ) : (
        <form onSubmit={send} className="space-y-2">
          <p className="font-bold text-stone-900">Registered with us last year? Skip the typing.</p>
          <p className="text-sm text-stone-700">
            Enter the parent email you used last year. We&apos;ll email you a link that fills in your family, address and
            contacts, so you only check them and add this year&apos;s details.
          </p>
          <div className="flex flex-col sm:flex-row gap-2">
            <label htmlFor="returning-email" className="sr-only">
              Parent email from last year
            </label>
            <input
              id="returning-email"
              type="email"
              inputMode="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-xl border-2 border-stone-200 bg-white px-3 py-2.5 text-base sm:text-sm text-stone-900 focus:border-forest-400 focus:outline-none"
            />
            <button
              type="submit"
              disabled={state === "sending" || !email.trim()}
              className="shrink-0 px-5 py-2.5 rounded-full bg-forest-800 text-white font-bold text-sm hover:bg-forest-900 disabled:opacity-50"
            >
              {state === "sending" ? "Sending…" : "Email me my link"}
            </button>
          </div>
          {error && <p className="text-xs font-semibold text-red-700">{error}</p>}
          <p className="text-xs text-stone-600">Or fill in the form below as usual. Use the same parent email as last year so we can match your family.</p>
        </form>
      )}
    </div>
  );
}
