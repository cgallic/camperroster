"use client";

import { useState } from "react";
import { MessageSquare } from "lucide-react";
import { track } from "@/lib/track";

/**
 * "Feedback" in the staff header: anyone who spots something broken, or wants
 * a change, types it here and Camper Roster is told.
 */
export default function FeedbackButton() {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  function close() {
    setOpen(false);
    setError(null);
    if (sent) {
      setSent(false);
      setMessage("");
    }
  }

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!message.trim()) {
      setError("Type what happened or what you want changed.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, pageUrl: window.location.pathname, userAgent: navigator.userAgent }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.error || json?.message || "Your feedback could not be sent. Please try again.");
      track("feedback_submitted", { page_path: window.location.pathname });
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Your feedback could not be sent. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Feedback"
        className="flex items-center gap-1.5 rounded-xl px-2 py-1.5 text-xs font-bold text-stone-700 hover:bg-stone-50 sm:px-3"
      >
        <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="hidden sm:inline">Feedback</span>
      </button>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-stone-900/30 px-4 pt-24"
          role="dialog"
          aria-modal="true"
          aria-labelledby="feedback-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) close();
          }}
        >
          <div className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-5 shadow-xl">
            <h2 id="feedback-title" className="font-display text-lg font-black text-stone-900">Feedback</h2>
            {sent ? (
              <div className="mt-3 space-y-4">
                <p className="text-sm text-stone-700">Thanks, Connor will see this.</p>
                <button
                  type="button"
                  onClick={close}
                  className="rounded-lg bg-forest-800 px-4 py-2 text-sm font-bold text-white hover:bg-forest-900"
                >
                  Close
                </button>
              </div>
            ) : (
              <form onSubmit={send} className="mt-2 space-y-3">
                <label className="block">
                  <span className="text-sm text-stone-600">See something broken, or want a change? Tell us what happened or what you want.</span>
                  <textarea
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    rows={5}
                    maxLength={5000}
                    autoFocus
                    className="mt-2 w-full rounded-lg border border-stone-200 px-3 py-2 text-sm"
                  />
                </label>
                {error && <p className="text-sm text-alert-red">{error}</p>}
                <div className="flex items-center justify-end gap-2">
                  <button type="button" onClick={close} className="rounded-lg px-3 py-2 text-sm font-bold text-stone-600 hover:bg-stone-50">
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={busy}
                    className="rounded-lg bg-forest-800 px-4 py-2 text-sm font-bold text-white hover:bg-forest-900 disabled:opacity-40"
                  >
                    {busy ? "Sending..." : "Send"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
