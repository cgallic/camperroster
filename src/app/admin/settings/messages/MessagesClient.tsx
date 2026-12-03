"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { setAutomaticMessage } from "./actions";

export type MessageView = {
  id: string;
  name: string;
  to: string;
  when: string;
  channel: string;
  approval: string;
  textSource: string | null;
  switchKey: string | null;
  subject: string | null;
  body: string | null;
  /** Link to edit the wording in Mail > Templates, when it lives there. */
  editHref: string | null;
  /** The camp has not stored its own copy yet, so the shipped wording is shown. */
  usingDefault: boolean;
  /** null when the message has no on/off switch. */
  on: boolean | null;
};

export default function MessagesClient({ messages, canToggle }: { messages: MessageView[]; canToggle: boolean }) {
  const [state, setState] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(messages.filter((m) => m.on !== null).map((m) => [m.id, m.on as boolean])),
  );
  const [notice, setNotice] = useState<{ id: string; ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  function toggle(m: MessageView) {
    if (!m.switchKey) return;
    const next = !state[m.id];
    startTransition(async () => {
      const result = await setAutomaticMessage(m.switchKey, next);
      if (result.ok) setState((s) => ({ ...s, [m.id]: next }));
      setNotice({ id: m.id, ok: result.ok, text: result.message });
    });
  }

  return (
    <div className="mt-6 space-y-3">
      {messages.map((m) => {
        const on = m.on === null ? null : state[m.id];
        return (
          <article key={m.id} className="space-y-3 rounded-2xl border border-stone-200 bg-white p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="font-display text-base font-bold text-stone-900">{m.name}</h2>
                <p className="mt-0.5 font-mono text-[10px] font-bold uppercase text-stone-500">{m.channel}</p>
              </div>
              {on !== null && (
                <button
                  type="button"
                  role="switch"
                  aria-checked={on}
                  aria-label={`${m.name}: ${on ? "on" : "off"}`}
                  disabled={!canToggle || pending}
                  onClick={() => toggle(m)}
                  title={canToggle ? undefined : "Only the camp director can turn this on or off."}
                  className={`rounded-full px-3 py-1 text-xs font-bold disabled:cursor-not-allowed disabled:opacity-60 ${
                    on ? "bg-forest-800 text-white" : "border border-stone-300 bg-white text-stone-600"
                  }`}
                >
                  {on ? "On" : "Off"}
                </button>
              )}
            </div>

            <dl className="grid gap-x-4 gap-y-1 text-sm sm:grid-cols-[8rem_1fr]">
              <dt className="font-semibold text-stone-500">Goes to</dt>
              <dd className="text-stone-800">{m.to}</dd>
              <dt className="font-semibold text-stone-500">When</dt>
              <dd className="text-stone-800">{m.when}</dd>
              <dt className="font-semibold text-stone-500">Approval</dt>
              <dd className="text-stone-800">{m.approval}</dd>
            </dl>

            {on === false && (
              <p className="rounded-lg bg-sun-50 px-3 py-2 text-sm text-stone-700">Turned off. This message is not sent.</p>
            )}
            {notice?.id === m.id && (
              <p className={`text-sm ${notice.ok ? "text-forest-800" : "text-alert-red"}`}>{notice.text}</p>
            )}

            {m.body ? (
              <details className="rounded-lg border border-stone-100 bg-stone-50 px-3 py-2">
                <summary className="cursor-pointer text-sm font-semibold text-stone-700">Show the current text</summary>
                <p className="mt-2 text-sm font-semibold text-stone-800">Subject: {m.subject}</p>
                <pre className="mt-2 whitespace-pre-wrap font-sans text-sm leading-relaxed text-stone-700">{m.body}</pre>
                {!m.editHref && <p className="mt-2 text-xs text-stone-500">Names and links above are examples.</p>}
              </details>
            ) : null}

            {m.editHref ? (
              <p className="text-sm">
                <Link href={m.editHref} className="font-semibold text-forest-800 underline underline-offset-2">
                  Edit this message
                </Link>
                {m.usingDefault && (
                  <span className="text-stone-500"> (uses the standard wording until you add it in Mail templates)</span>
                )}
              </p>
            ) : (
              m.textSource && <p className="text-xs text-stone-500">{m.textSource}</p>
            )}
          </article>
        );
      })}
    </div>
  );
}
