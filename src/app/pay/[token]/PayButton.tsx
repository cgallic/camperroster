"use client";

import { useState } from "react";
import { track } from "@/lib/track";

/** Starts Stripe Checkout for this invoice, proving access with the page's own token. */
export default function PayButton({ invoiceId, payToken, label }: { invoiceId: string; payToken: string; label: string }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pay = async () => {
    track("payment_started", { kind: "family_tuition", source: "pay_page" });
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/stripe/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ invoiceId, payToken }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || !body.checkoutUrl) throw new Error(body.error ?? "Online payment is unavailable right now.");
      window.location.assign(body.checkoutUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Online payment is unavailable right now.");
      setLoading(false);
    }
  };

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={pay}
        disabled={loading}
        className="px-6 py-3 rounded-full bg-forest-800 text-white font-bold text-sm hover:bg-forest-900 disabled:opacity-50"
      >
        {loading ? "Opening secure checkout…" : label}
      </button>
      {error && <p className="text-xs font-semibold text-red-700">{error}</p>}
    </div>
  );
}
