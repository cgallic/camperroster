import Link from "next/link";
import { Check, ChevronRight } from "lucide-react";
import { Badge, Panel } from "@/components/ui";
import type { ActionItem, SetupItem } from "@/lib/setup-status";

/** What is waiting on the director, from real counts. Only non-zero items show. */
export function NeedsActionPanel({ items }: { items: ActionItem[] }) {
  return (
    <Panel title="Needs your action" description="Counts from this camp's records right now." bodyClassName="p-0">
      {items.length === 0 ? (
        <p className="px-5 py-6 text-sm text-stone-500">Nothing needs you right now.</p>
      ) : (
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
      )}
    </Panel>
  );
}

/** Setup left to do. Collapses to one line once every item is done. */
export function SetupChecklistPanel({ items }: { items: SetupItem[] }) {
  const done = items.filter((i) => i.done).length;
  const allDone = done === items.length;
  const summary = `${done} of ${items.length} done`;

  if (allDone) {
    return (
      <details className="rounded-2xl border border-stone-200 bg-white px-5 py-3 text-sm">
        <summary className="cursor-pointer font-semibold text-stone-700">Setup checklist: all {items.length} done</summary>
        <SetupList items={items} />
      </details>
    );
  }

  return (
    <Panel
      title="Setup checklist"
      description="What is left before registration runs on its own."
      actions={<Badge tone="pending">{summary}</Badge>}
      bodyClassName="p-0"
    >
      <SetupList items={items} />
    </Panel>
  );
}

function SetupList({ items }: { items: SetupItem[] }) {
  // Open items first, so the next thing to do is at the top.
  const ordered = [...items.filter((i) => !i.done), ...items.filter((i) => i.done)];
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
