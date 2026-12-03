import {
  expandRepeats,
  isBlank,
  parseRepeatKey,
  repeatKey,
  visibleFields,
  type AnswerValue,
  type FieldType,
  type FormAnswers,
  type FormField,
} from "./forms.ts";

/**
 * Answers that need a person to look before a camper is accepted: prescription
 * medication, special needs, an aide in school, allergies. The director marks
 * which questions flag in the form builder; a family submission that raises one
 * is stored with the flag so Current Intake and Director Home show it until
 * someone marks it reviewed. A flag never blocks or changes acceptance.
 *
 * Shared by the builder (browser) and the intake API route; keep it free of
 * React and of anything that only exists in one runtime.
 */

/**
 * Stored on form_fields.flag_when.
 * - any: any real answer to a text question ("none" or "n/a" does not count).
 * - eq: one answer, e.g. "Yes" on a yes/no question or a checked checkbox.
 * - in: any of these chosen options (select, radio, multiselect).
 */
export type FlagRule = { op: "any" } | { op: "eq"; value: string } | { op: "in"; values: string[] };

export type RaisedFlag = {
  field_key: string;
  /** The staff-facing reason: flag_label, or the question's label. */
  label: string;
  /** The answer as staff read it. */
  answer: string;
  /** 1-based copy of a repeated (per-camper) question. */
  camper_index?: number;
  camper_name?: string;
  /** The registration the camper copy became; filled in by the intake route. */
  registration_id?: string;
};

export type FlaggableField = Pick<
  FormField,
  "id" | "field_key" | "label" | "field_type" | "options" | "visible_when" | "section" | "display_order" | "repeat_count_field"
> & {
  flag_when?: unknown;
  flag_label?: string | null;
};

/** Types that can carry a flag at all. A heading has no answer; a file or signature is not something to review here. */
export const FLAGGABLE_TYPES: FieldType[] = [
  "text",
  "textarea",
  "email",
  "phone",
  "number",
  "date",
  "select",
  "radio",
  "multiselect",
  "checkbox",
];

/** The rule a newly flagged question starts with. */
export function defaultFlagRule(type: FieldType): FlagRule {
  if (type === "checkbox") return { op: "eq", value: "Yes" };
  if (type === "select" || type === "radio" || type === "multiselect") return { op: "in", values: [] };
  return { op: "any" };
}

/** Reads flag_when defensively; anything unusable means "no flag". */
export function normalizeFlagRule(raw: unknown): FlagRule | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const { op, value, values } = raw as { op?: unknown; value?: unknown; values?: unknown };
  if (op === "any") return { op: "any" };
  if (op === "eq" && (typeof value === "string" || typeof value === "number" || typeof value === "boolean")) {
    const v = String(value).trim();
    return v ? { op: "eq", value: v } : null;
  }
  if (op === "in" && Array.isArray(values)) {
    return { op: "in", values: values.filter((v) => typeof v === "string" || typeof v === "number").map((v) => String(v).trim()).filter(Boolean) };
  }
  return null;
}

const TRUE_WORDS = new Set(["yes", "true", "checked", "on", "1"]);
/** What families type to mean "nothing" in a free-text question. */
const NOTHING_WORDS = new Set(["none", "no", "n/a", "na", "nope", "nothing", "-", "no allergies", "none known"]);

function same(answer: string | number, expected: string): boolean {
  return String(answer).trim().toLowerCase() === expected.trim().toLowerCase();
}

/**
 * Whether one answer meets a rule. Also used by document_types.required_when,
 * so "required only when this answer matches" reads answers the same way a
 * flag does.
 */
export function matches(rule: FlagRule, value: AnswerValue): boolean {
  if (isBlank(value)) return false;
  if (rule.op === "any") {
    return typeof value === "string" ? !NOTHING_WORDS.has(value.trim().toLowerCase().replace(/\.$/, "")) : true;
  }
  const expected = rule.op === "eq" ? [rule.value] : rule.values;
  if (expected.length === 0) return false;
  // A checkbox stores true/false: "Yes" means checked.
  if (typeof value === "boolean") return expected.some((e) => TRUE_WORDS.has(e.trim().toLowerCase()) === value);
  const answers = Array.isArray(value) ? value : [value as string | number];
  return answers.some((a) => expected.some((e) => same(a, e)));
}

function answerText(value: AnswerValue): string {
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (Array.isArray(value)) return value.join(", ");
  return String(value ?? "").trim().slice(0, 300);
}

/**
 * The flags these answers raise. Only questions the person was actually shown
 * count: a hidden question's stale answer flags nothing. A repeated question
 * flags per camper and says which one.
 */
export function evaluateFlags(fields: FlaggableField[], answers: FormAnswers): RaisedFlag[] {
  const flagged = fields.filter((f) => normalizeFlagRule(f.flag_when) && FLAGGABLE_TYPES.includes(f.field_type));
  if (flagged.length === 0) return [];

  const base = new Map(fields.map((f) => [f.field_key, f]));
  const shown = visibleFields(expandRepeats(fields as FormField[], answers), answers) as FlaggableField[];

  const out: RaisedFlag[] = [];
  for (const field of shown) {
    const rule = normalizeFlagRule(field.flag_when);
    if (!rule || !FLAGGABLE_TYPES.includes(field.field_type)) continue;
    const value = answers[field.field_key];
    if (!matches(rule, value)) continue;

    const copy = parseRepeatKey(field.field_key);
    const original = copy && base.get(copy.base)?.repeat_count_field ? base.get(copy.base)! : null;
    const flag: RaisedFlag = {
      field_key: field.field_key,
      label: (field.flag_label ?? "").trim() || field.label || field.field_key,
      answer: answerText(value),
    };
    if (original && copy) {
      flag.camper_index = copy.index;
      const name = answers[repeatKey("camper_first_name", copy.index)];
      if (typeof name === "string" && name.trim()) flag.camper_name = name.trim();
    }
    out.push(flag);
  }
  return out;
}

/** Reads stored form_submissions.flags defensively. */
export function readStoredFlags(raw: unknown): RaisedFlag[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const f = item as Record<string, unknown>;
    if (typeof f.field_key !== "string") return [];
    return [{
      field_key: f.field_key,
      label: typeof f.label === "string" ? f.label : f.field_key,
      answer: typeof f.answer === "string" ? f.answer : "",
      ...(typeof f.camper_index === "number" ? { camper_index: f.camper_index } : {}),
      ...(typeof f.camper_name === "string" ? { camper_name: f.camper_name } : {}),
      ...(typeof f.registration_id === "string" ? { registration_id: f.registration_id } : {}),
    }];
  });
}

/**
 * Ties each camper's flags to the registration their copy became. Copy n of
 * the camper block is registration n (the intake RPC creates them in order);
 * a question asked once for the household goes on the first.
 */
export function attachRegistrations(flags: RaisedFlag[], registrationIds: string[]): RaisedFlag[] {
  return flags.map((f) => {
    const id = registrationIds[(f.camper_index ?? 1) - 1] ?? registrationIds[0];
    return id ? { ...f, registration_id: id } : f;
  });
}

/** One short line for a flag, e.g. "Prescription medication (Sam): Yes". */
export function describeFlag(flag: RaisedFlag): string {
  const who = flag.camper_name ?? (flag.camper_index ? `camper ${flag.camper_index}` : null);
  return `${flag.label}${who ? ` (${who})` : ""}${flag.answer ? `: ${flag.answer}` : ""}`;
}
