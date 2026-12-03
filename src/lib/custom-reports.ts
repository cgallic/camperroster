import { normalizeOptions, optionLabel, optionValue, parseRepeatKey, MAX_REPEATS, type FormAnswers } from "./forms.ts";

/**
 * Custom reports: "every boy under 5th grade with a food allergy", "campers on
 * prescription medication". A report is a population, a list of columns and a
 * list of filters (all of them must match). Columns are built-in fields (name,
 * grade, cabin, health profile...) or any question on this season's forms.
 *
 * Framework-free on purpose: the browser uses it to describe filters, the API
 * uses it to run the report, and the tests run it under node.
 */

export const REPORT_POPULATIONS = ["campers", "volunteers"] as const;
export type ReportPopulation = (typeof REPORT_POPULATIONS)[number];

export const POPULATION_LABELS: Record<ReportPopulation, string> = {
  campers: "Campers",
  volunteers: "Volunteers",
};

/** How a field behaves in a filter: which operators make sense for it. */
export type FieldKind = "text" | "option" | "yesno" | "number" | "grade";

export type ReportField = {
  /** "b:<name>" for a built-in field, "f:<field_key>" for a form question. */
  key: string;
  label: string;
  group: string;
  kind: FieldKind;
  /** For option fields: the stored value and the label people read. */
  options?: { value: string; label: string }[];
};

export const FILTER_OPS = ["eq", "in", "contains", "answered", "empty", "yes", "no", "lte", "gte"] as const;
export type FilterOp = (typeof FILTER_OPS)[number];

export const OP_LABELS: Record<FilterOp, string> = {
  eq: "equals",
  in: "is one of",
  contains: "contains",
  answered: "is answered",
  empty: "is empty",
  yes: "is yes",
  no: "is no or blank",
  lte: "is at most",
  gte: "is at least",
};

/** Operators that need no value. */
export const UNARY_FILTER_OPS: FilterOp[] = ["answered", "empty", "yes", "no"];

export function opsForKind(kind: FieldKind): FilterOp[] {
  switch (kind) {
    case "option":
      return ["in", "eq", "answered", "empty"];
    case "yesno":
      return ["yes", "no", "answered", "empty"];
    case "number":
    case "grade":
      return ["lte", "gte", "eq", "answered", "empty"];
    default:
      return ["contains", "eq", "answered", "empty", "yes", "no"];
  }
}

export type ReportFilter = { field: string; op: FilterOp; value?: string | number | string[] | null };

export type ReportDefinition = {
  population: ReportPopulation;
  columns: string[];
  filters: ReportFilter[];
  /** Column to sort by; rows keep load order when unset. */
  sortBy?: string | null;
};

export const EMPTY_DEFINITION: ReportDefinition = {
  population: "campers",
  columns: ["b:fullName", "b:grade", "b:cabin"],
  filters: [],
  sortBy: null,
};

export type CellValue = string | number | boolean | string[] | null | undefined;
export type ReportRow = { id: string; values: Record<string, CellValue> };

// ---------------------------------------------------------------------------
// Built-in fields
// ---------------------------------------------------------------------------

type BuiltIn = Omit<ReportField, "key"> & { name: string };

const CAMPER_BUILT_INS: BuiltIn[] = [
  { name: "fullName", label: "Camper name", group: "Camper", kind: "text" },
  { name: "firstName", label: "First name", group: "Camper", kind: "text" },
  { name: "lastName", label: "Last name", group: "Camper", kind: "text" },
  { name: "preferredName", label: "Preferred name", group: "Camper", kind: "text" },
  { name: "gender", label: "Gender", group: "Camper", kind: "option" },
  { name: "grade", label: "Grade", group: "Camper", kind: "grade" },
  { name: "age", label: "Age", group: "Camper", kind: "number" },
  { name: "birthDate", label: "Date of birth", group: "Camper", kind: "text" },
  { name: "cabin", label: "Cabin", group: "Camper", kind: "option" },
  { name: "status", label: "Registration status", group: "Registration", kind: "option" },
  { name: "who", label: "Who", group: "Registration", kind: "option" },
  { name: "returning", label: "Returning", group: "Registration", kind: "yesno" },
  { name: "waitlisted", label: "On the waitlist", group: "Registration", kind: "yesno" },
  { name: "guardianName", label: "Guardian name", group: "Guardian", kind: "text" },
  { name: "guardianEmail", label: "Guardian email", group: "Guardian", kind: "text" },
  { name: "guardianPhone", label: "Guardian phone", group: "Guardian", kind: "text" },
  { name: "householdName", label: "Household", group: "Guardian", kind: "text" },
  { name: "hasAllergies", label: "Has allergies", group: "Health", kind: "yesno" },
  { name: "allergyDetails", label: "Allergy details", group: "Health", kind: "text" },
  { name: "hasEpipen", label: "Has an EpiPen", group: "Health", kind: "yesno" },
  { name: "epipenLocation", label: "EpiPen location", group: "Health", kind: "text" },
  { name: "dietaryRestrictions", label: "Dietary restrictions", group: "Health", kind: "text" },
  { name: "hasMedications", label: "Takes medication", group: "Health", kind: "yesno" },
  { name: "medicationDetails", label: "Medication details", group: "Health", kind: "text" },
  { name: "medicalConditions", label: "Medical conditions", group: "Health", kind: "text" },
  { name: "specialCareNotes", label: "Special care notes", group: "Health", kind: "text" },
  { name: "physicianName", label: "Physician", group: "Health", kind: "text" },
  { name: "physicianPhone", label: "Physician phone", group: "Health", kind: "text" },
];

const VOLUNTEER_BUILT_INS: BuiltIn[] = [
  { name: "fullName", label: "Volunteer name", group: "Volunteer", kind: "text" },
  { name: "firstName", label: "First name", group: "Volunteer", kind: "text" },
  { name: "lastName", label: "Last name", group: "Volunteer", kind: "text" },
  { name: "email", label: "Email", group: "Volunteer", kind: "text" },
  { name: "phone", label: "Phone", group: "Volunteer", kind: "text" },
  { name: "age", label: "Age", group: "Volunteer", kind: "number" },
  { name: "population", label: "Teen or adult", group: "Volunteer", kind: "option" },
  { name: "roleApplied", label: "Role applied for", group: "Volunteer", kind: "text" },
  { name: "serviceAreas", label: "Area of service", group: "Volunteer", kind: "option" },
  { name: "cabin", label: "Cabin", group: "Volunteer", kind: "option" },
  { name: "timing", label: "Timing", group: "Volunteer", kind: "option" },
  { name: "status", label: "Registration status", group: "Registration", kind: "option" },
  { name: "returning", label: "Returning", group: "Registration", kind: "yesno" },
  { name: "backgroundStatus", label: "Background check", group: "Registration", kind: "text" },
  { name: "firstTimeCounselor", label: "First-time counselor", group: "Registration", kind: "yesno" },
];

/** Built-in fields for a population, with any option lists the caller knows (cabins, genders...). */
export function builtInFields(
  population: ReportPopulation,
  options: Partial<Record<string, { value: string; label: string }[]>> = {},
): ReportField[] {
  const list = population === "campers" ? CAMPER_BUILT_INS : VOLUNTEER_BUILT_INS;
  return list.map(({ name, ...rest }) => ({
    ...rest,
    key: `b:${name}`,
    ...(rest.kind === "option" ? { options: options[name] ?? [] } : {}),
  }));
}

// ---------------------------------------------------------------------------
// Form questions as fields
// ---------------------------------------------------------------------------

export type FormFieldRow = {
  field_key: string;
  label: string;
  field_type: string;
  options: unknown;
  display_order?: number | null;
};

/** Field types that hold no answer a report could show. */
const SKIPPED_TYPES = new Set(["section_heading", "signature", "file"]);

function kindForType(type: string): FieldKind {
  if (type === "select" || type === "radio" || type === "multiselect") return "option";
  if (type === "checkbox") return "yesno";
  if (type === "number") return "number";
  return "text";
}

/**
 * Questions from one population's forms as report fields, one per field_key.
 * The first form listed wins a key's label, so pass the live versions first.
 * Option lists from every form are merged so an older version's answers still
 * filter.
 */
export function formQuestionFields(forms: { title: string; fields: FormFieldRow[] }[]): ReportField[] {
  const byKey = new Map<string, ReportField>();
  for (const form of forms) {
    const ordered = [...form.fields].sort((a, b) => (a.display_order ?? 0) - (b.display_order ?? 0));
    for (const f of ordered) {
      if (SKIPPED_TYPES.has(f.field_type)) continue;
      const label = (f.label ?? "").trim() || f.field_key.replace(/_/g, " ");
      const kind = kindForType(f.field_type);
      const options = normalizeOptions(f.options).map((o) => ({ value: optionValue(o), label: optionLabel(o) }));
      const key = `f:${f.field_key}`;
      const existing = byKey.get(key);
      if (existing) {
        if (existing.options && kind === "option") {
          for (const o of options) {
            if (!existing.options.some((e) => e.value === o.value)) existing.options.push(o);
          }
        }
        continue;
      }
      byKey.set(key, {
        key,
        label,
        group: `Form: ${form.title}`,
        kind,
        ...(kind === "option" ? { options } : {}),
      });
    }
  }
  return [...byKey.values()];
}

// ---------------------------------------------------------------------------
// Per-camper answers
// ---------------------------------------------------------------------------

export type SubmissionForCampers = {
  registrationId: string | null;
  familyId: string | null;
  answers: FormAnswers;
  submittedAt: string | null;
};

export type CamperIdentity = {
  registrationId: string;
  familyId: string | null;
  firstName: string;
  lastName: string;
  birthDate: string | null;
};

const norm = (v: unknown) => String(v ?? "").trim().toLowerCase();

/**
 * Which copy of the repeated camper block in a household's answers is this
 * camper. A family form stores camper n's answers under `<key>__n`; the
 * submission row links only to the household's first registration, so the
 * copy is found by name (and birth date when two match). Returns null when no
 * copy matches.
 */
export function camperCopyIndex(answers: FormAnswers, camper: CamperIdentity): number | null {
  const first = norm(camper.firstName);
  const last = norm(camper.lastName);
  const birth = (camper.birthDate ?? "").slice(0, 10);
  const matches: number[] = [];
  for (let n = 1; n <= MAX_REPEATS; n += 1) {
    if (norm(answers[`camper_first_name__${n}`]) === first && norm(answers[`camper_last_name__${n}`]) === last) {
      matches.push(n);
    }
  }
  if (matches.length > 1 && birth) {
    const exact = matches.find((n) => String(answers[`camper_birth_date__${n}`] ?? "").slice(0, 10) === birth);
    if (exact) return exact;
  }
  return matches[0] ?? null;
}

/** True when the answers hold any repeated (`__n`) key. */
function hasRepeats(answers: FormAnswers): boolean {
  return Object.keys(answers).some((k) => parseRepeatKey(k) !== null);
}

/**
 * One answer per question for this camper: household questions as asked,
 * repeated questions from this camper's copy only. Several submissions (a
 * family that filled the form twice) are layered oldest first, so the newest
 * non-blank answer wins.
 */
export function answersForCamper(submissions: SubmissionForCampers[], camper: CamperIdentity): FormAnswers {
  const mine = submissions
    .filter(
      (s) =>
        s.registrationId === camper.registrationId ||
        (camper.familyId !== null && s.familyId !== null && s.familyId === camper.familyId),
    )
    .sort((a, b) => String(a.submittedAt ?? "").localeCompare(String(b.submittedAt ?? "")));

  const out: FormAnswers = {};
  for (const s of mine) {
    const answers = s.answers ?? {};
    const direct = s.registrationId === camper.registrationId;
    let copy: number | null = null;
    if (hasRepeats(answers)) {
      copy = camperCopyIndex(answers, camper);
      // The submission is linked to the household's first camper, so a
      // direct link with no name match (a preferred name typed) is copy 1.
      if (copy === null && direct) copy = 1;
      // Another child's sheet in the same household: take only the household
      // questions from it.
    } else if (!direct) {
      // A sheet with no camper block, linked to a sibling: its single-camper
      // answers are about that sibling, unless the name says otherwise.
      const sameName =
        norm(answers.camper_first_name) === norm(camper.firstName) &&
        norm(answers.camper_last_name) === norm(camper.lastName);
      if (!sameName && answers.camper_first_name !== undefined) continue;
    }

    for (const [key, value] of Object.entries(answers)) {
      const repeat = parseRepeatKey(key);
      let target = key;
      if (repeat) {
        if (copy === null || repeat.index !== copy) continue;
        target = repeat.base;
      }
      if (isBlankCell(value) && !isBlankCell(out[target])) continue;
      out[target] = value;
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// The filter evaluator
// ---------------------------------------------------------------------------

export function isBlankCell(value: CellValue): boolean {
  if (value === null || value === undefined) return true;
  if (typeof value === "string") return value.trim() === "";
  if (Array.isArray(value)) return value.every((v) => String(v ?? "").trim() === "");
  return false;
}

const YES_WORDS = new Set(["yes", "y", "true", "1", "on", "checked"]);

/** A yes answer: true, "Yes", "yes, I consent", "true", 1. */
export function isYes(value: CellValue): boolean {
  if (value === true) return true;
  if (value === false || value === null || value === undefined) return false;
  if (typeof value === "number") return value !== 0;
  if (Array.isArray(value)) return value.some((v) => isYes(v));
  const text = value.trim().toLowerCase();
  if (YES_WORDS.has(text)) return true;
  return /^yes\b/.test(text);
}

/** Leading number of an answer: 4 -> 4, "4th grade" -> 4, "K" -> null. */
export function leadingNumber(value: CellValue): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value !== "string") return null;
  const match = /^\s*(-?\d+(?:\.\d+)?)/.exec(value);
  return match ? Number(match[1]) : null;
}

function asList(value: CellValue): string[] {
  if (value === null || value === undefined) return [];
  if (Array.isArray(value)) return value.map((v) => norm(v));
  return [norm(value)];
}

function filterValues(value: ReportFilter["value"]): string[] {
  if (value === null || value === undefined) return [];
  if (Array.isArray(value)) return value.map((v) => norm(v)).filter(Boolean);
  return String(value)
    .split(",")
    .map((v) => norm(v))
    .filter(Boolean);
}

/** True when one cell passes one filter. */
export function matchesFilter(value: CellValue, filter: ReportFilter): boolean {
  switch (filter.op) {
    case "answered":
      return !isBlankCell(value);
    case "empty":
      return isBlankCell(value);
    case "yes":
      return isYes(value);
    case "no":
      return !isYes(value);
    case "eq": {
      const wanted = norm(Array.isArray(filter.value) ? filter.value[0] : filter.value);
      const a = leadingNumber(value);
      const b = leadingNumber(wanted);
      if (typeof value === "number" && b !== null) return a === b;
      return asList(value).includes(wanted);
    }
    case "in": {
      const wanted = filterValues(filter.value);
      if (!wanted.length) return true;
      return asList(value).some((v) => wanted.includes(v));
    }
    case "contains": {
      const needle = norm(Array.isArray(filter.value) ? filter.value.join(" ") : filter.value);
      if (!needle) return true;
      if (isBlankCell(value)) return false;
      const hay = Array.isArray(value) ? value.join(" ") : String(value);
      return hay.toLowerCase().includes(needle);
    }
    case "lte":
    case "gte": {
      const a = leadingNumber(value);
      const b = leadingNumber(typeof filter.value === "number" ? filter.value : String(filter.value ?? ""));
      if (a === null || b === null) return false;
      return filter.op === "lte" ? a <= b : a >= b;
    }
    default:
      return true;
  }
}

/** True when a row passes every filter (AND). A filter on an unknown field matches nothing. */
export function matchesAll(row: ReportRow, filters: ReportFilter[]): boolean {
  return filters.every((f) => matchesFilter(row.values[f.field], f));
}

function compareCells(a: CellValue, b: CellValue): number {
  const blankA = isBlankCell(a);
  const blankB = isBlankCell(b);
  if (blankA || blankB) return blankA === blankB ? 0 : blankA ? 1 : -1;
  const na = leadingNumber(a as CellValue);
  const nb = leadingNumber(b as CellValue);
  if (na !== null && nb !== null && na !== nb) return na - nb;
  return formatCell(a).localeCompare(formatCell(b), undefined, { sensitivity: "base", numeric: true });
}

/** Filters, then sorts, the rows. */
export function runReport(rows: ReportRow[], definition: ReportDefinition): ReportRow[] {
  const kept = rows.filter((r) => matchesAll(r, definition.filters));
  const sortBy = definition.sortBy;
  if (sortBy) {
    return kept
      .map((row, index) => ({ row, index }))
      .sort((x, y) => compareCells(x.row.values[sortBy], y.row.values[sortBy]) || x.index - y.index)
      .map((x) => x.row);
  }
  return kept;
}

/** A cell as people read it. */
export function formatCell(value: CellValue, options?: { value: string; label: string }[]): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  const label = (v: string) => options?.find((o) => o.value === v)?.label ?? v;
  if (Array.isArray(value)) return value.map((v) => label(String(v))).join("; ");
  return label(String(value));
}

/** RFC 4180 CSV with a header row. Cells that look like formulas are quoted with a leading apostrophe. */
export function toCsv(headers: string[], rows: string[][]): string {
  const cell = (v: string) => {
    let text = v ?? "";
    if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
    return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  return [headers, ...rows].map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
}

// ---------------------------------------------------------------------------
// Parsing a saved or posted definition
// ---------------------------------------------------------------------------

const FIELD_KEY_RE = /^[bf]:[A-Za-z0-9_]{1,120}$/;

/** Reads a definition defensively; anything malformed is dropped rather than trusted. */
export function parseDefinition(raw: unknown): ReportDefinition {
  const obj = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const population: ReportPopulation = obj.population === "volunteers" ? "volunteers" : "campers";
  const columns = Array.isArray(obj.columns)
    ? [...new Set(obj.columns.filter((c): c is string => typeof c === "string" && FIELD_KEY_RE.test(c)))].slice(0, 60)
    : [];
  const filters: ReportFilter[] = Array.isArray(obj.filters)
    ? obj.filters
        .map((f) => (f && typeof f === "object" ? (f as Record<string, unknown>) : null))
        .filter((f): f is Record<string, unknown> => f !== null)
        .filter((f) => typeof f.field === "string" && FIELD_KEY_RE.test(f.field))
        .filter((f) => (FILTER_OPS as readonly string[]).includes(String(f.op)))
        .map((f) => {
          const value = f.value;
          const clean =
            Array.isArray(value)
              ? value.map((v) => String(v)).slice(0, 100)
              : typeof value === "number" || typeof value === "string"
                ? value
                : null;
          return { field: f.field as string, op: f.op as FilterOp, value: clean };
        })
        .slice(0, 30)
    : [];
  const sortBy = typeof obj.sortBy === "string" && FIELD_KEY_RE.test(obj.sortBy) ? obj.sortBy : null;
  return { population, columns, filters, sortBy };
}

/** A plain-words summary of the filters, for the mail queue label. */
export function describeFilters(filters: ReportFilter[], fields: ReportField[]): string {
  const byKey = new Map(fields.map((f) => [f.key, f]));
  return filters
    .map((f) => {
      const field = byKey.get(f.field);
      const label = field?.label ?? f.field.slice(2);
      if (UNARY_FILTER_OPS.includes(f.op)) return `${label} ${OP_LABELS[f.op]}`;
      const values = Array.isArray(f.value) ? f.value : [String(f.value ?? "")];
      const shown = values.map((v) => field?.options?.find((o) => o.value === v)?.label ?? v).join(", ");
      return `${label} ${OP_LABELS[f.op]} ${shown}`;
    })
    .join(", ");
}

export type ReportTable = { headers: string[]; columns: string[]; ids: string[]; rows: string[][] };

/**
 * Runs the definition and shapes the result as a table of display strings.
 * Columns naming a field the catalog no longer has (a question removed from
 * the form) are dropped, so an old template still opens.
 */
export function tabulate(rows: ReportRow[], definition: ReportDefinition, fields: ReportField[]): ReportTable {
  const byKey = new Map(fields.map((f) => [f.key, f]));
  const columns = definition.columns.filter((c) => byKey.has(c));
  const kept = runReport(rows, definition);
  return {
    headers: columns.map((c) => byKey.get(c)!.label),
    columns,
    ids: kept.map((r) => r.id),
    rows: kept.map((r) => columns.map((c) => formatCell(r.values[c], byKey.get(c)!.options))),
  };
}
