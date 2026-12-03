"use client";

import { useState, useTransition } from "react";
import { Badge, Button, Panel } from "@/components/ui";
import { describeRequiredWhen, type RequiredWhen } from "@/lib/document-carry-over";
import { defaultFlagRule } from "@/lib/form-flags";
import { optionLabel, optionValue, type FieldOption, type FieldType } from "@/lib/forms";
import { saveRequiredWhen } from "./actions";

export type ConditionQuestion = { key: string; label: string; type: FieldType; options: FieldOption[] };
export type TypeRow = { id: string; name: string; required: boolean; rule: RequiredWhen | null };

const OPTION_TYPES: FieldType[] = ["select", "radio", "multiselect"];
const labelClass = "block text-xs font-bold text-stone-600 mb-1";
const inputClass = "w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm";

export default function DocumentTypesClient({
  rows,
  questions,
  ready,
}: {
  rows: TypeRow[];
  questions: ConditionQuestion[];
  ready: boolean;
}) {
  if (rows.length === 0) {
    return (
      <Panel>
        <p className="text-sm text-stone-700">No camper document types yet.</p>
      </Panel>
    );
  }
  return (
    <div className="space-y-3">
      {!ready && (
        <Panel className="border-sun-100 bg-sun-50">
          <p className="text-sm text-sun-600">
            Conditions can be set once the latest database update is applied. Every required document is owed by every camper until then.
          </p>
        </Panel>
      )}
      {rows.map((row) => (
        <TypeCard key={row.id} row={row} questions={questions} ready={ready} />
      ))}
    </div>
  );
}

function TypeCard({ row, questions, ready }: { row: TypeRow; questions: ConditionQuestion[]; ready: boolean }) {
  const [saved, setSaved] = useState<RequiredWhen | null>(row.rule);
  const [draft, setDraft] = useState<RequiredWhen | null>(row.rule);
  const [editing, setEditing] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  const labelFor = (key: string) => questions.find((q) => q.key === key)?.label ?? null;
  const question = draft ? questions.find((q) => q.key === draft.field_key) ?? null : null;

  function pickQuestion(key: string) {
    const q = questions.find((x) => x.key === key);
    setDraft(q ? { field_key: q.key, ...defaultFlagRule(q.type) } : null);
  }

  function save(next: RequiredWhen | null) {
    setMessage(null);
    startTransition(async () => {
      const result = await saveRequiredWhen(row.id, next);
      setMessage({ ok: result.ok, text: result.message });
      if (result.ok) {
        setSaved(next);
        setEditing(false);
      }
    });
  }

  const chosen = draft?.op === "in" ? draft.values : draft?.op === "eq" ? [draft.value] : [];
  const toggle = (value: string, on: boolean) => {
    if (!draft) return;
    const values = on ? [...chosen.filter((v) => v !== value), value] : chosen.filter((v) => v !== value);
    setDraft({ field_key: draft.field_key, op: "in", values });
  };

  return (
    <Panel>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-stone-900">{row.name}</span>
            {!row.required && <Badge>Optional</Badge>}
          </div>
          {row.required && <p className="text-sm text-stone-600">{describeRequiredWhen(saved, saved ? labelFor(saved.field_key) : null)}</p>}
        </div>
        {row.required && ready && !editing && (
          <Button variant="secondary" size="sm" onClick={() => { setDraft(saved); setEditing(true); setMessage(null); }}>
            Change
          </Button>
        )}
      </div>

      {editing && (
        <div className="mt-3 space-y-3 rounded-xl border border-stone-200 bg-stone-50 p-3">
          <div>
            <label className={labelClass}>Who owes it</label>
            <select
              className={inputClass}
              value={draft ? "when" : "all"}
              onChange={(e) => (e.target.value === "all" ? setDraft(null) : questions[0] && pickQuestion(questions[0].key))}
            >
              <option value="all">Every camper</option>
              <option value="when" disabled={questions.length === 0}>Only when an answer matches</option>
            </select>
            {questions.length === 0 && (
              <p className="mt-1 text-xs text-stone-500">This season&apos;s family form has no questions to choose from yet.</p>
            )}
          </div>

          {draft && (
            <>
              <div>
                <label className={labelClass}>Question on the family form</label>
                <select className={inputClass} value={draft.field_key} onChange={(e) => pickQuestion(e.target.value)}>
                  {!question && <option value={draft.field_key}>{draft.field_key}</option>}
                  {questions.map((q) => (
                    <option key={q.key} value={q.key}>{q.label}</option>
                  ))}
                </select>
              </div>
              {question && OPTION_TYPES.includes(question.type) ? (
                <div>
                  <p className={labelClass}>Required when the answer is</p>
                  <div className="flex flex-wrap gap-x-4 gap-y-1">
                    {question.options.map((o) => (
                      <label key={optionValue(o)} className="flex items-center gap-1.5 text-sm text-stone-800">
                        <input
                          type="checkbox"
                          checked={chosen.includes(optionValue(o))}
                          onChange={(e) => toggle(optionValue(o), e.target.checked)}
                          className="w-4 h-4 accent-forest-800"
                        />
                        {optionLabel(o)}
                      </label>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="text-xs text-stone-500">
                  {question?.type === "checkbox"
                    ? "Required when the box is checked."
                    : "Required for any real answer. \"None\" or \"N/A\" does not count."}
                </p>
              )}
              <p className="text-xs text-stone-500">A camper with no answer to this question still owes it.</p>
            </>
          )}

          <div className="flex flex-wrap gap-2">
            <Button variant="primary" size="sm" disabled={pending} onClick={() => save(draft)}>
              {pending ? "Saving" : "Save"}
            </Button>
            <Button variant="quiet" size="sm" disabled={pending} onClick={() => { setEditing(false); setDraft(saved); }}>
              Cancel
            </Button>
          </div>
        </div>
      )}
      {message && (
        <p role={message.ok ? "status" : "alert"} className={`mt-2 text-xs font-semibold ${message.ok ? "text-forest-800" : "text-alert-red"}`}>
          {message.text}
        </p>
      )}
    </Panel>
  );
}
