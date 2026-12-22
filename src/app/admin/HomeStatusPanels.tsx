import Link from "next/link";
import { Check, ChevronDown, ChevronRight } from "lucide-react";
import { Badge, Panel } from "@/components/ui";
import { orderSetupSteps } from "@/lib/next-step";
import type { ActionItem, SetupItem } from "@/lib/setup-status";

/**
 * Everything else waiting on the director, from real counts. Only non-zero
 * items show; the one already shown as the next step is left out.
 */
export function NeedsActionPanel({ items, title = "Also waiting on you" }: { items: ActionItem[]; title?: string }) {
  if (items.length === 0) return null;
  return (
    <Panel title={title} bodyClassName="p-0">
      <ul className="divide-y divide-stone-100">
        {items.map((item) => (
          <li key={item.key}>
            <Link href={item.href} className="flex items-center justify-between gap-3 px-5 py-3 text-sm hover:bg-stone-50">
              <span className="min-w-0">
                <b className="mr-1.5 font-display text-base font-extrabold text-stone-900">{item.count}</b>
                <span className="text-stone-700">{item.label}</span>
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 text-stone-400" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

/** Folded section: one line until opened, so the home screen stays short. */
export function Fold({ summary, badge, children }: { summary: string; badge?: React.ReactNode; children: React.ReactNode }) {
  return (
    <details className="group rounded-2xl border border-stone-200 bg-white">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-3.5 text-sm font-semibold text-stone-800 [&::-webkit-details-marker]:hidden">
        <span>{summary}</span>
        <span className="flex items-center gap-2">
          {badge}
          <ChevronDown className="h-4 w-4 text-stone-400 transition-transform group-open:rotate-180" aria-hidden />
        </span>
      </summary>
      <div className="border-t border-stone-100">{children}</div>
    </details>
  );
}

/** Setup left to do, folded to one line. The next open item is already the next step. */
export function SetupChecklistPanel({ items }: { items: SetupItem[] }) {
  const done = items.filter((i) => i.done).length;
  const allDone = done === items.length;
  return (
    <Fold
      summary={allDone ? `Setup checklist: all ${items.length} done` : "Setup checklist"}
      badge={allDone ? undefined : <Badge tone="pending">{`${done} of ${items.length} done`}</Badge>}
    >
      <SetupList items={items} />
    </Fold>
  );
}

function SetupList({ items }: { items: SetupItem[] }) {
  // Open items first, in the order to do them, so the list matches the next step.
  const sorted = orderSetupSteps(items);
  const ordered = [...sorted.filter((i) => !i.done), ...sorted.filter((i) => i.done)];
  return (
    <ul className="divide-y divide-stone-100">
      {ordered.map((item) => (
        <li key={item.key} className="flex items-start gap-3 px-5 py-3">
          <span
            className={
              "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border " +
              (item.done ? "border-forest-600 bg-forest-600 text-white" : "border-stone-300 bg-white")
            }
            aria-label={item.done ? "Done" : "Not done"}
          >
            {item.done && <Check className="h-3 w-3" aria-hidden />}
          </span>
          <div className="min-w-0 flex-1">
            <p className={"text-sm font-semibold " + (item.done ? "text-stone-500" : "text-stone-900")}>{item.label}</p>
            {item.detail && <p className="mt-0.5 text-xs text-stone-500">{item.detail}</p>}
          </div>
          {!item.done && (
            <Link href={item.href} className="shrink-0 text-xs font-bold text-forest-700 underline">
              Fix
            </Link>
          )}
        </li>
      ))}
    </ul>
  );
}
