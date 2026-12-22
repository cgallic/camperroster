"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, Copy, PartyPopper } from "lucide-react";
import { buttonClass } from "@/components/ui";
import type { NextStep } from "@/lib/next-step";

const EYEBROW: Record<NextStep["kind"], string> = {
  action: "Next step",
  setup: "Next step to finish setup",
  share: "You're ready",
  clear: "All caught up",
};

/** The one thing to do now, at the top of Director Home. */
export default function NextStepCard({ step }: { step: NextStep }) {
  const [copied, setCopied] = useState(false);
  const quiet = step.kind === "clear";

  const copy = async () => {
    if (!step.shareUrl) return;
    try {
      await navigator.clipboard.writeText(step.shareUrl);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section
      aria-label="Next step"
      className={
        "rounded-2xl border px-5 py-5 sm:px-6 " +
        (quiet ? "border-stone-200 bg-white" : "border-forest-200 bg-forest-50")
      }
    >
      <p className="text-[11px] font-bold uppercase tracking-wide text-forest-700">{EYEBROW[step.kind]}</p>
      <div className="mt-1 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 font-display text-xl font-extrabold text-stone-900 sm:text-2xl">
            {step.kind === "share" && <PartyPopper className="h-5 w-5 shrink-0 text-forest-700" aria-hidden />}
            {step.title}
          </h2>
          {step.detail && <p className="mt-1 text-sm text-stone-600">{step.detail}</p>}
          {step.shareUrl && <p className="mt-2 break-all font-mono text-xs text-stone-700">{step.shareUrl}</p>}
        </div>
        {step.href && step.cta && (
          <div className="flex shrink-0 flex-wrap gap-2">
            {step.shareUrl && (
              <button type="button" onClick={copy} className={buttonClass("primary")}>
                {copied ? <Check className="h-3.5 w-3.5" aria-hidden /> : <Copy className="h-3.5 w-3.5" aria-hidden />}
                {copied ? "Copied" : "Copy link"}
              </button>
            )}
            <Link
              href={step.href}
              target={step.shareUrl ? "_blank" : undefined}
              className={buttonClass(step.shareUrl ? "secondary" : "primary", "md", "px-4 py-2.5 text-sm")}
            >
              {step.cta}
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}
