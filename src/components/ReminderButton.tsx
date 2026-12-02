"use client";

import { useState } from "react";
import { Mail } from "lucide-react";
import { Button } from "@/components/ui";

type Summary = { families: number; recipients: number; households: string[]; unreachable: string[]; queued: number };

async function call(body: unknown): Promise<Summary> {
  const res = await fetch("/api/admin/finance/reminders", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json?.error || "That did not go through");
  return json as Summary;
}

/**
 * A reminder a person sends on purpose. It first asks the server who would
 * get it and shows that count in a confirm box; only after "OK" does it ask
 * the server to queue the emails, which the mail dispatch then posts.
 */
export default function ReminderButton({
  kind,
  invoiceId,
  label,
  what,
  size = "sm",
  variant = "quiet",
}: {
  kind: "balance" | "documents";
  invoiceId?: string;
  label: string;
  /** Used in the confirm text, e.g. "a balance reminder". */
  what: string;
  size?: "sm" | "md";
  variant?: "primary" | "secondary" | "quiet";
}) {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

  const run = async () => {
    setBusy(true);
    setResult(null);
    try {
      const preview = await call({ kind, invoiceId });
      const noEmail = preview.unreachable.length
        ? `\n\nNo email address on file for: ${preview.unreachable.join(", ")}. They will not get it.`
        : "";
      if (preview.families === 0) {
        setResult({ tone: "error", text: `Nobody to send ${what} to.${noEmail.replace(/\n\n/, " ")}` });
        return;
      }
      const who =
        preview.families === 1
          ? `${preview.households[0]} (${preview.recipients} ${preview.recipients === 1 ? "address" : "addresses"})`
          : `${preview.families} families (${preview.recipients} addresses)`;
      if (!window.confirm(`Send ${what} to ${who} now?${noEmail}`)) return;
      const sent = await call({ kind, invoiceId, send: true });
      setResult({
        tone: "ok",
        text: `Queued ${sent.queued} ${sent.queued === 1 ? "email" : "emails"}. They go out within a few minutes.`,
      });
    } catch (e) {
      setResult({ tone: "error", text: e instanceof Error ? e.message : String(e) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <span className="inline-flex flex-col items-end gap-1">
      <Button variant={variant} size={size} disabled={busy} onClick={run}>
        <Mail className="h-3.5 w-3.5" /> {busy ? "Checking…" : label}
      </Button>
      {result && (
        <span className={`text-[11px] font-semibold ${result.tone === "ok" ? "text-forest-800" : "text-alert-red"}`}>
          {result.text}
        </span>
      )}
    </span>
  );
}
