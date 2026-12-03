import {
  emptyAnswers,
  expandRepeats,
  parseRepeatKey,
  pickKnownAnswers,
  validateSubmission,
  visibleFields,
  type AnswerValue,
  type FormAnswers,
  type FormField,
  type ValidationResult,
} from "./forms.ts";

/**
 * Splits a public form into steps ("Step 2 of 5: Emergency Contacts") so a
 * family can fill it in parts. Framework-free so the rules are unit tested;
 * the renderer only decides which step is on screen.
 *
 * Steps follow the form's existing sections. Sections with only one or two
 * questions (a single waiver, a photo release) are folded together or into
 * the step before, so nobody clicks through a page per checkbox. Nothing here
 * changes what is submitted: every step reads and writes the same answers.
 */

/** A step with fewer questions than this is folded into a neighbour. */
export const MIN_STEP_FIELDS = 3;
/** Past this many steps, the two smallest neighbours are merged. */
export const MAX_STEPS = 7;

export type FormStep = {
  title: string;
  /** Base field keys (before repeats are expanded), in display order. */
  fieldKeys: string[];
};

type Group = { section: string | null; title: string | null; fields: FormField[] };

const isQuestion = (f: Pick<FormField, "field_type">) => f.field_type !== "section_heading";
const questionCount = (g: Group) => g.fields.filter(isQuestion).length;

function joinTitles(titles: (string | null)[]): string | null {
  const unique = [...new Set(titles.filter((t): t is string => Boolean(t)))];
  if (!unique.length) return null;
  if (unique.length === 1) return unique[0];
  return `${unique.slice(0, -1).join(", ")} and ${unique[unique.length - 1]}`;
}

function combine(groups: Group[], title: string | null): Group {
  return { section: groups[0].section, title, fields: groups.flatMap((g) => g.fields) };
}

/**
 * Breaks at each change of `section`. A form that uses no sections at all
 * breaks at each titled section_heading instead. A repeated block (one copy
 * per camper) is never split across steps.
 */
function groupForSteps(fields: FormField[]): Group[] {
  const ordered = [...fields].sort((a, b) => a.display_order - b.display_order);
  const useSections = ordered.some((f) => f.section?.trim());
  const groups: Group[] = [];
  for (const field of ordered) {
    const section = field.section?.trim() || null;
    const headingLabel = field.field_type === "section_heading" ? field.label?.trim() || null : null;
    const last = groups[groups.length - 1];
    const prev = last?.fields[last.fields.length - 1];
    const sameRepeat = Boolean(field.repeat_count_field && prev?.repeat_count_field === field.repeat_count_field);

    let starts: boolean;
    if (!last) starts = true;
    else if (sameRepeat) starts = false;
    else if (useSections) starts = section !== last.section;
    else starts = Boolean(headingLabel);

    if (starts) groups.push({ section, title: section ?? headingLabel, fields: [field] });
    else last.fields.push(field);
  }
  return groups;
}

export function splitIntoSteps(fields: FormField[]): FormStep[] {
  const groups = groupForSteps(fields);
  const merged: Group[] = [];
  let leading: Group[] = []; // tiny groups before any full step, folded into the next one
  let run: Group[] = []; // consecutive tiny groups

  const flushRun = () => {
    if (!run.length) return;
    const total = run.reduce((n, g) => n + questionCount(g), 0);
    if (total >= MIN_STEP_FIELDS) merged.push(combine(run, joinTitles(run.map((g) => g.title))));
    else if (merged.length) {
      const prev = merged[merged.length - 1];
      merged[merged.length - 1] = combine([prev, ...run], prev.title);
    } else leading = [...leading, ...run];
    run = [];
  };

  for (const group of groups) {
    if (questionCount(group) < MIN_STEP_FIELDS) {
      run.push(group);
      continue;
    }
    flushRun();
    if (leading.length) {
      merged.push(combine([...leading, group], group.title ?? joinTitles(leading.map((g) => g.title))));
      leading = [];
    } else merged.push(group);
  }
  flushRun();
  // Every group was tiny: one step holding everything.
  if (!merged.length && leading.length) merged.push(combine(leading, joinTitles(leading.map((g) => g.title))));

  while (merged.length > MAX_STEPS) {
    let best = 0;
    for (let i = 1; i < merged.length - 1; i += 1) {
      if (questionCount(merged[i]) + questionCount(merged[i + 1]) < questionCount(merged[best]) + questionCount(merged[best + 1])) {
        best = i;
      }
    }
    const pair = [merged[best], merged[best + 1]];
    merged.splice(best, 2, combine(pair, joinTitles(pair.map((g) => g.title))));
  }

  return merged.map((g, i) => ({
    title: g.title ?? (i === 0 ? "Your details" : "More questions"),
    fieldKeys: g.fields.map((f) => f.field_key),
  }));
}

/** Which step a field key belongs to, including a repeated copy like `camper_first_name__2`. -1 if none. */
export function stepIndexOf(steps: FormStep[], key: string): number {
  const find = (k: string) => steps.findIndex((s) => s.fieldKeys.includes(k));
  const direct = find(key);
  if (direct !== -1) return direct;
  const parsed = parseRepeatKey(key);
  return parsed ? find(parsed.base) : -1;
}

/** The step's questions as laid out now (repeats expanded), shown or hidden. */
export function stepLayout(laidOut: FormField[], steps: FormStep[], index: number): FormField[] {
  return laidOut.filter((f) => stepIndexOf(steps, f.field_key) === index);
}

/** Whether the step currently shows anything to answer (a camper step with no campers does not). */
export function stepHasQuestions(fields: FormField[], steps: FormStep[], index: number, answers: FormAnswers): boolean {
  const shown = visibleFields(expandRepeats(fields, answers), answers);
  return stepLayout(shown, steps, index).some(isQuestion);
}

/**
 * The same checks as submitting, kept to this step's questions. Hidden
 * conditional questions are skipped exactly as validateSubmission skips them.
 */
export function validateStep(fields: FormField[], steps: FormStep[], index: number, answers: FormAnswers): ValidationResult {
  const result = validateSubmission(fields, answers);
  if (result.ok) return result;
  const errors: Record<string, string> = {};
  for (const [key, message] of Object.entries(result.errors)) {
    if (stepIndexOf(steps, key) === index) errors[key] = message;
  }
  return Object.keys(errors).length ? { ok: false, errors } : { ok: true };
}

/** The earliest step holding one of these errors, or -1. */
export function firstStepWithError(steps: FormStep[], errors: Record<string, string>): number {
  const indexes = Object.keys(errors)
    .map((k) => stepIndexOf(steps, k))
    .filter((i) => i !== -1);
  return indexes.length ? Math.min(...indexes) : -1;
}

// Progress saved in the browser --------------------------------------------------

/** One saved draft per camp, form and version, so an edited form never reloads stale answers. */
export function progressStorageKey(campId: string, formId: string, version: number | string): string {
  return `camperroster:form-progress:${campId}:${formId}:v${version}`;
}

/** Types never kept in the browser: uploads, and signatures (signed again on return). */
const UNSAVED_TYPES = new Set(["file", "signature"]);

function unsavedKeys(fields: FormField[], answers: FormAnswers): Set<string> {
  return new Set(
    expandRepeats(fields, answers)
      .filter((f) => UNSAVED_TYPES.has(f.field_type))
      .map((f) => f.field_key)
  );
}

export type SavedProgress = { answers: FormAnswers; step: number; savedAt: string };

/** What goes into localStorage: the answers minus files and signatures, and the step. */
export function progressToSave(fields: FormField[], answers: FormAnswers, step: number, now: Date = new Date()): SavedProgress {
  const skip = unsavedKeys(fields, answers);
  const kept: FormAnswers = {};
  for (const [k, v] of Object.entries(pickKnownAnswers(fields, answers))) {
    if (!skip.has(k)) kept[k] = v;
  }
  return { answers: kept, step, savedAt: now.toISOString() };
}

function isAnswerValue(v: unknown): v is AnswerValue {
  if (v === null || ["string", "number", "boolean"].includes(typeof v)) return true;
  return Array.isArray(v) && v.every((x) => typeof x === "string");
}

/**
 * Reads a saved draft defensively: unknown keys, odd shapes, files and
 * signatures are dropped, and the step is clamped. Null when nothing usable.
 */
export function restoreProgress(fields: FormField[], steps: FormStep[], raw: unknown): { answers: FormAnswers; step: number } | null {
  if (!raw || typeof raw !== "object") return null;
  const saved = raw as { answers?: unknown; step?: unknown };
  if (!saved.answers || typeof saved.answers !== "object" || Array.isArray(saved.answers)) return null;

  const clean: FormAnswers = {};
  for (const [k, v] of Object.entries(saved.answers as Record<string, unknown>)) {
    if (isAnswerValue(v)) clean[k] = v;
  }
  const known = pickKnownAnswers(fields, clean);
  const skip = unsavedKeys(fields, known);
  const answers: FormAnswers = emptyAnswers(fields);
  for (const [k, v] of Object.entries(known)) {
    if (!skip.has(k)) answers[k] = v;
  }
  const stepNum = typeof saved.step === "number" && Number.isFinite(saved.step) ? Math.floor(saved.step) : 0;
  const step = Math.min(Math.max(stepNum, 0), Math.max(steps.length - 1, 0));
  return { answers, step };
}
