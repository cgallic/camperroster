"use client";

import { track } from "@/lib/track";

/**
 * "Open the demo camp" button. Posts to /api/demo/enter, which signs the
 * visitor in to the read-only sample camp and lands them on `next` (a staff
 * screen). No form fields, no email, no call.
 */
export default function TryDemoButton({
  next = "/admin",
  source,
  label = "Open the demo camp",
  className = "px-8 py-4 rounded-xl bg-white border-2 border-stone-900 hover:bg-stone-50 text-stone-950 font-black text-sm shadow-md",
}: {
  next?: string;
  source: string;
  label?: string;
  className?: string;
}) {
  return (
    <form action="/api/demo/enter" method="post" onSubmit={() => track("demo_opened", { source, next })} className="inline">
      <input type="hidden" name="next" value={next} />
      <button type="submit" className={className}>
        {label}
      </button>
    </form>
  );
}
