"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type CampOption = { campId: string; campName: string; role: string };

/**
 * The camp this account is working in. A plain label for single-camp
 * accounts; a picker only when the account belongs to two or more camps.
 */
export default function CampSwitcher({ current, camps }: { current: CampOption; camps: CampOption[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (camps.length < 2) {
    return (
      <span className="max-w-48 truncate text-xs font-bold text-forest-900" title={current.campName}>
        {current.campName}
      </span>
    );
  }

  async function onChange(campId: string) {
    if (campId === current.campId) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/camps/switch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ campId }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok || !body?.success) {
        setError(body?.message ?? "Could not switch camps.");
        setBusy(false);
        return;
      }
      router.replace(body.redirectTo ?? "/admin");
      router.refresh();
    } catch {
      setError("Could not switch camps.");
      setBusy(false);
    }
  }

  return (
    <label className="flex min-w-0 items-center gap-1.5">
      <span className="sr-only">Camp</span>
      <select
        value={current.campId}
        disabled={busy}
        onChange={(e) => onChange(e.target.value)}
        className="max-w-56 truncate rounded-lg border border-forest-100 bg-forest-50 px-2 py-1 text-xs font-bold text-forest-900 disabled:opacity-50"
        aria-label="Switch camp"
      >
        {camps.map((camp) => (
          <option key={camp.campId} value={camp.campId}>
            {camp.campName}
          </option>
        ))}
      </select>
      {error && <span className="text-xs font-semibold text-red-700" role="alert">{error}</span>}
    </label>
  );
}
