"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { previewMessageTemplate, saveMessageTemplate, setAutomaticMessage, setDocumentReminderSchedule } from "./actions";

type Text = { subject: string; body: string };
type Preview = Text & { unfilled: string[] };

export type MessageView = {
  id: string;
  name: string;
  to: string;
  trigger: string;
  when: string;
  channel: string;
  approval: string;
  textSource: string | null;
  switchKey: string | null;
  /** null when the message has no on/off switch. */
  on: boolean | null;
  /** What goes out today, with example names and links. */
  preview: Preview | null;
  /** Present when the wording can be edited on this page. */
  editor: {
    code: string;
    placeholders: { key: string; label: string }[];
    /** The editor opens with this. */
    draft: Text;
    /** "Start from the standard wording" puts this back. */
    standard: Text;
  } | null;
  /** Says when the standard (or camp-wide) wording is still the one sent. */
  wordingNote: string | null;
  schedule: { daysBefore: number | null; daysAfter: number | null; formsDueOn: string | null } | null;
};

export default function MessagesClient({ messages, canToggle }: { messages: MessageView[]; canToggle: boolean }) {
  // Keyed by switch, since several messages can share one (the form receipts).
  const [switches, setSwitches] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(messages.filter((m) => m.switchKey && m.on !== null).map((m) => [m.switchKey as string, m.on as boolean])),
  );
  const [notice, setNotice] = useState<{ id: string; ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  function toggle(m: MessageView) {
    if (!m.switchKey) return;
    const key = m.switchKey;
    const next = !switches[key];
    startTransition(async () => {
      const result = await setAutomaticMessage(key, next);
      if (result.ok) setSwitches((s) => ({ ...s, [key]: next }));
      setNotice({ id: m.id, ok: result.ok, text: result.message });
    });
  }

  return (
    <>
      <section className="mt-6 overflow-x-auto rounded-2xl border border-stone-200 bg-white">
        <h2 className="px-5 pt-4 font-display text-base font-bold text-stone-900">At a glance</h2>
        <table className="mt-2 w-full min-w-[36rem] text-left text-sm">
          <thead className="font-mono text-[10px] font-bold uppercase text-stone-500">
            <tr>
              <th className="px-5 py-2">Message</th>
              <th className="px-3 py-2">Goes to</th>
              <th className="px-3 py-2">When</th>
              <th className="px-5 py-2">On</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {messages.map((m) => {
              const on = m.switchKey ? switches[m.switchKey] : null;
              return (
                <tr key={m.id} className="align-top">
                  <td className="px-5 py-2">
                    <a href={`#msg-${m.id}`} className="font-semibold text-forest-800 underline underline-offset-2">
                      {m.name}
                    </a>
                  </td>
                  <td className="px-3 py-2 text-stone-700">{m.to}</td>
                  <td className="px-3 py-2 text-stone-700">{m.schedule ? m.when : m.trigger}</td>
                  <td className="px-5 py-2 text-stone-700">{on === null || on === undefined ? "Always" : on ? "On" : "Off"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>

      <div className="mt-6 space-y-3">
        {messages.map((m) => {
          const on = m.switchKey ? switches[m.switchKey] ?? null : null;
          return (
            <article key={m.id} id={`msg-${m.id}`} className="scroll-mt-32 space-y-3 rounded-2xl border border-stone-200 bg-white p-5">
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
                <dt className="font-semibold text-stone-500">Trigger</dt>
                <dd className="text-stone-800">{m.trigger}</dd>
                <dt className="font-semibold text-stone-500">When</dt>
                <dd className="text-stone-800">{m.when}</dd>
                <dt className="font-semibold text-stone-500">Approval</dt>
                <dd className="text-stone-800">{m.approval}</dd>
              </dl>

              {on === false && (
                <p className="rounded-lg bg-sun-50 px-3 py-2 text-sm text-stone-700">
                  Turned off. This message is not sent.{m.switchKey === "form_confirmation" ? " This switch covers every form received email." : ""}
                </p>
              )}
              {notice?.id === m.id && (
                <p className={`text-sm ${notice.ok ? "text-forest-800" : "text-alert-red"}`}>{notice.text}</p>
              )}

              {m.schedule && <ScheduleForm message={m} canEdit={canToggle} />}

              {m.preview && (
                <details className="rounded-lg border border-stone-100 bg-stone-50 px-3 py-2">
                  <summary className="cursor-pointer text-sm font-semibold text-stone-700">Preview</summary>
                  <PreviewBody preview={m.preview} />
                </details>
              )}

              {m.editor ? (
                <>
                  {m.wordingNote && <p className="text-xs text-stone-500">{m.wordingNote}</p>}
                  <Editor message={m} />
                </>
              ) : (
                m.textSource && <p className="text-xs text-stone-500">{m.textSource}</p>
              )}
            </article>
          );
        })}
      </div>
    </>
  );
}

function PreviewBody({ preview }: { preview: Preview }) {
  return (
    <div className="mt-2">
      <p className="text-sm font-semibold text-stone-800">Subject: {preview.subject}</p>
      <pre className="mt-2 whitespace-pre-wrap font-sans text-sm leading-relaxed text-stone-700">{preview.body}</pre>
      <p className="mt-2 text-xs text-stone-500">Names, amounts and links are examples.</p>
      {preview.unfilled.length > 0 && (
        <p className="mt-1 text-xs font-semibold text-alert-red">
          Not filled in: {preview.unfilled.map((k) => `{{${k}}}`).join(", ")}
        </p>
      )}
    </div>
  );
}

function Editor({ message }: { message: MessageView }) {
  const editor = message.editor!;
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Text>(editor.draft);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  function change(patch: Partial<Text>) {
    setDraft((d) => ({ ...d, ...patch }));
    setPreview(null);
  }

  function showPreview() {
    setNotice(null);
    startTransition(async () => {
      const result = await previewMessageTemplate(editor.code, draft.subject, draft.body);
      if (result.ok) setPreview(result.preview);
      else setNotice({ ok: false, text: result.message });
    });
  }

  function save() {
    setNotice(null);
    startTransition(async () => {
      const result = await saveMessageTemplate(editor.code, draft.subject, draft.body);
      setNotice({ ok: result.ok, text: result.message });
      if (result.ok) router.refresh();
    });
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="text-sm font-semibold text-forest-800 underline underline-offset-2"
      >
        Edit wording
      </button>
    );
  }

  return (
    <div className="space-y-3 rounded-lg border border-stone-200 p-3">
      <label className="block">
        <span className="font-mono text-[10px] font-bold uppercase text-stone-500">Subject</span>
        <input
          value={draft.subject}
          onChange={(e) => change({ subject: e.target.value })}
          className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2 text-sm"
        />
      </label>
      <label className="block">
        <span className="font-mono text-[10px] font-bold uppercase text-stone-500">Message</span>
        <textarea
          value={draft.body}
          rows={14}
          onChange={(e) => change({ body: e.target.value })}
          className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2 text-sm leading-relaxed"
        />
      </label>
      <div className="text-xs text-stone-600">
        <p className="font-semibold text-stone-700">Filled in for each person:</p>
        <ul className="mt-1 space-y-0.5">
          {editor.placeholders.map((p) => (
            <li key={p.key}>
              <code className="font-mono text-[11px]">{`{{${p.key}}}`}</code> {p.label}
            </li>
          ))}
        </ul>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={pending}
          onClick={showPreview}
          className="rounded-lg border border-stone-300 bg-white px-4 py-2 text-sm font-bold text-stone-700 hover:bg-stone-50 disabled:opacity-40"
        >
          Preview
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={save}
          className="rounded-lg bg-forest-800 px-4 py-2 text-sm font-bold text-white hover:bg-forest-900 disabled:opacity-40"
        >
          Save wording
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() => change(editor.standard)}
          className="px-2 py-2 text-xs font-semibold text-stone-600 underline underline-offset-2"
        >
          Start from the standard wording
        </button>
        <button
          type="button"
          onClick={() => {
            setOpen(false);
            setDraft(editor.draft);
            setPreview(null);
            setNotice(null);
          }}
          className="px-2 py-2 text-xs font-semibold text-stone-600 underline underline-offset-2"
        >
          Cancel
        </button>
      </div>
      <p className="text-xs text-stone-500">Preview first. Saving makes the new wording live for the next message that goes out.</p>

      {notice && <p className={`text-sm ${notice.ok ? "text-forest-800" : "text-alert-red"}`}>{notice.text}</p>}
      {preview && (
        <div className="rounded-lg border border-stone-100 bg-stone-50 px-3 py-2">
          <p className="text-sm font-semibold text-stone-700">Preview of your edit</p>
          <PreviewBody preview={preview} />
        </div>
      )}
    </div>
  );
}

function ScheduleForm({ message, canEdit }: { message: MessageView; canEdit: boolean }) {
  const schedule = message.schedule!;
  const router = useRouter();
  const [before, setBefore] = useState(schedule.daysBefore === null ? "" : String(schedule.daysBefore));
  const [after, setAfter] = useState(schedule.daysAfter === null ? "" : String(schedule.daysAfter));
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  function save() {
    setNotice(null);
    startTransition(async () => {
      const result = await setDocumentReminderSchedule(before.trim(), after.trim());
      setNotice({ ok: result.ok, text: result.message });
      if (result.ok) router.refresh();
    });
  }

  const input = "mt-1 w-24 rounded-lg border border-stone-200 px-3 py-2 text-sm disabled:bg-stone-50";
  return (
    <div className="space-y-2 rounded-lg border border-stone-200 p-3">
      <div className="flex flex-wrap items-end gap-4">
        <label className="block text-sm">
          <span className="font-mono text-[10px] font-bold uppercase text-stone-500">Days before due date</span>
          <input type="number" min={1} max={60} inputMode="numeric" placeholder="Off" value={before} disabled={!canEdit} onChange={(e) => setBefore(e.target.value)} className={`block ${input}`} />
        </label>
        <label className="block text-sm">
          <span className="font-mono text-[10px] font-bold uppercase text-stone-500">Days after due date</span>
          <input type="number" min={1} max={60} inputMode="numeric" placeholder="Off" value={after} disabled={!canEdit} onChange={(e) => setAfter(e.target.value)} className={`block ${input}`} />
        </label>
        {canEdit && (
          <button
            type="button"
            disabled={pending}
            onClick={save}
            className="rounded-lg bg-forest-800 px-4 py-2 text-sm font-bold text-white hover:bg-forest-900 disabled:opacity-40"
          >
            Save days
          </button>
        )}
      </div>
      <p className="text-xs text-stone-500">
        Leave a box empty to turn that reminder off. For example, 7 before and 3 after.
        {schedule.formsDueOn ? ` The active season's forms are due ${schedule.formsDueOn}.` : " Set a forms due date on the active season first."}
        {canEdit ? "" : " Only the camp director can change these."}
      </p>
      {notice && <p className={`text-sm ${notice.ok ? "text-forest-800" : "text-alert-red"}`}>{notice.text}</p>}
    </div>
  );
}
