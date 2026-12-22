import { createHmac } from "node:crypto";
import {
  normalizeOptions,
  optionLabel,
  optionValue,
  parseRepeatKey,
  type AnswerValue,
  type FormAnswers,
  type FormField,
} from "./forms.ts";
import { FAMILY_INTAKE_KEYS } from "./form-family-intake.ts";
import { signPurposeToken, verifyPurposeToken } from "./signed-payload.ts";

/**
 * Returning families confirm last year's answers instead of typing them again.
 *
 * Last year's answers hold children's details, so nothing is shown until the
 * family proves it owns the parent email on file: the form emails a link, the
 * link sets a short browser session, and only then does the form open filled
 * in. Everything here is pure so the rules are testable without a database.
 */

/** The emailed link works for 30 minutes. */
export const RETURNING_LINK_TTL_SECONDS = 30 * 60;
/** Once opened, the filled-in form stays available in that browser for 2 hours. */
export const RETURNING_SESSION_TTL_SECONDS = 2 * 60 * 60;
export const RETURNING_SESSION_COOKIE = "cr_returning_family";

const LINK_PURPOSE = "returning_family_link";
const SESSION_PURPOSE = "returning_family_session";

export type ReturningClaims = { campId: string; familyId: string; guardianId: string; email: string };

/**
 * The signing secret. PUBLIC_INTAKE_TOKEN_SECRET when it is set; otherwise one
 * derived from the service-role key, which every deployment has, so the
 * feature never silently disappears for want of a new variable.
 */
export function returningSecret(env: Record<string, string | undefined> = process.env): string | null {
  if (env.PUBLIC_INTAKE_TOKEN_SECRET) return env.PUBLIC_INTAKE_TOKEN_SECRET;
  const service = env.SUPABASE_SERVICE_ROLE_KEY;
  return service ? createHmac("sha256", service).update("camperroster:returning-family", "utf8").digest("hex") : null;
}

function toClaims(raw: Record<string, string> | null): ReturningClaims | null {
  if (!raw?.campId || !raw.familyId || !raw.guardianId || !raw.email) return null;
  return { campId: raw.campId, familyId: raw.familyId, guardianId: raw.guardianId, email: raw.email };
}

export function issueReturningLinkToken(claims: ReturningClaims, secret = returningSecret(), now?: number) {
  return signPurposeToken(LINK_PURPOSE, claims, RETURNING_LINK_TTL_SECONDS, secret, now);
}
export function verifyReturningLinkToken(token: string | null | undefined, secret = returningSecret(), now?: number) {
  return toClaims(verifyPurposeToken(LINK_PURPOSE, token, secret, now));
}
export function issueReturningSession(claims: ReturningClaims, secret = returningSecret(), now?: number) {
  return signPurposeToken(SESSION_PURPOSE, claims, RETURNING_SESSION_TTL_SECONDS, secret, now);
}
export function verifyReturningSession(token: string | null | undefined, secret = returningSecret(), now?: number) {
  return toClaims(verifyPurposeToken(SESSION_PURPOSE, token, secret, now));
}

export function normalizeEmail(value: unknown): string {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

export function looksLikeEmail(value: string): boolean {
  return value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

// ---------------------------------------------------------------------------
// What is on file, and how it becomes answers
// ---------------------------------------------------------------------------

export type CamperOnFile = { first_name: string; last_name: string; gender: string | null; birth_date: string | null };

export type FamilyOnFile = {
  guardian: {
    first_name: string | null;
    last_name: string | null;
    email: string;
    phone: string | null;
    street: string | null;
    city: string | null;
    state: string | null;
    zip: string | null;
  };
  campers: CamperOnFile[];
  /** The household's most recent form answers, keyed by question. */
  lastAnswers: FormAnswers | null;
  /** Household answers from an imported registration workbook, already keyed by question. */
  imported: Record<string, string> | null;
};

/**
 * Columns of the registration workbooks camps import (Camp Hope's 2022-2026
 * Master Registration) and the form question each one answers. Only questions
 * the form actually asks are filled.
 */
export const IMPORT_COLUMN_TO_FIELD: Readonly<Record<string, string>> = {
  "Church Affiliation": "are_you_affiliated_with_a_church_or_community_if",
  "Second Parent First Name": "second_parent_guardian_name_first",
  "Second Parent Last Name": "second_parent_guardian_name_last",
  "Second Parent Email": "second_parent_guardian_email",
  "Second Parent Cell Phone": "second_parent_guardian_cell_phone",
  "Primary Emergency First Name": "primary_emergency_contact_first",
  "Primary Emergency Last Name": "primary_emergency_contact_last",
  "Primary Emergency Phone": "emergency_contact_phone_number",
  "Secondary Emergency First Name": "secondary_emergency_contact_first",
  "Secondary Emergency Last Name": "secondary_emergency_contact_last",
  "Secondary Emergency Phone": "secondary_emergency_contact_phone_number",
};

/** Maps one imported workbook row to form keys, skipping blanks. */
export function importedAnswers(sourceData: Record<string, unknown> | null | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!sourceData) return out;
  for (const [column, key] of Object.entries(IMPORT_COLUMN_TO_FIELD)) {
    const value = sourceData[column];
    if (value === null || value === undefined) continue;
    const text = String(value).trim();
    if (text && text.toLowerCase() !== "none" && text.toLowerCase() !== "n/a") out[key] = text;
  }
  return out;
}

const NEVER_CARRIED_TYPES = new Set(["signature", "file", "checkbox", "section_heading"]);
const AGREEMENT_WORDS = /consent|waiver|agree|polic(y|ies)|release|signature|initials?\b|acknowledg/i;
/** Changes every year, so the family picks it fresh. */
const YEARLY_KEY = /(^|_)(age|grade|grades)(_|$)/i;
const YEARLY_LABEL = /\b(age|grade)\b/i;

/**
 * Whether last year's answer to this question may be shown again. Agreements
 * and signatures are made again each year, and age and grade change, so those
 * start blank.
 */
export function isCarriedOver(field: Pick<FormField, "field_key" | "label" | "field_type" | "options">): boolean {
  if (NEVER_CARRIED_TYPES.has(field.field_type)) return false;
  if (AGREEMENT_WORDS.test(field.field_key) || AGREEMENT_WORDS.test(field.label ?? "")) return false;
  if (YEARLY_KEY.test(field.field_key) || YEARLY_LABEL.test(field.label ?? "")) return false;
  // A choice with a single option is an "I accept" button.
  if ((field.field_type === "radio" || field.field_type === "select") && normalizeOptions(field.options).length === 1) return false;
  return true;
}

function blank(value: AnswerValue): boolean {
  return value === null || value === undefined || (typeof value === "string" && value.trim() === "") || (Array.isArray(value) && value.length === 0);
}

/**
 * The value as this question can hold it, or undefined when it cannot: a
 * choice must still be one of the options (matched by value, then label,
 * ignoring case), a date must be a date.
 */
export function fitAnswer(field: Pick<FormField, "field_type" | "options">, value: AnswerValue): AnswerValue | undefined {
  if (blank(value)) return undefined;
  const options = normalizeOptions(field.options);
  const match = (raw: string) => {
    const wanted = raw.trim().toLowerCase();
    const hit = options.find((o) => optionValue(o).toLowerCase() === wanted) ?? options.find((o) => optionLabel(o).toLowerCase() === wanted);
    return hit ? optionValue(hit) : undefined;
  };
  switch (field.field_type) {
    case "select":
    case "radio":
      return Array.isArray(value) ? undefined : match(String(value));
    case "multiselect": {
      const list = (Array.isArray(value) ? value : String(value).split(",")).map((v) => match(String(v))).filter((v): v is string => Boolean(v));
      return list.length ? list : undefined;
    }
    case "date": {
      const text = String(value).slice(0, 10);
      return /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : undefined;
    }
    case "number":
      return Number.isFinite(Number(value)) ? String(value) : undefined;
    default:
      return Array.isArray(value) ? value.join(", ") : String(value).trim();
  }
}

function nameKey(first: unknown, last: unknown): string {
  return `${String(first ?? "").trim().toLowerCase()}|${String(last ?? "").trim().toLowerCase()}`;
}

/**
 * Answers to start the returning-family form with. Order of trust, freshest
 * last: the imported workbook, then last year's form answers, then the
 * household records (which every submission updates).
 */
export function buildReturningPrefill(fields: FormField[], onFile: FamilyOnFile): FormAnswers {
  const K = FAMILY_INTAKE_KEYS;
  const byKey = new Map(fields.map((f) => [f.field_key, f]));
  const out: FormAnswers = {};

  const put = (key: string, value: AnswerValue, opts: { force?: boolean } = {}) => {
    const field = byKey.get(parseRepeatKey(key)?.base ?? key) ?? byKey.get(key);
    if (!field) return;
    if (!opts.force && !isCarriedOver(field)) return;
    const fitted = fitAnswer(field, value);
    if (fitted !== undefined) out[key] = fitted;
  };

  const countKeyOf = byKey.get(K.camperFirstName)?.repeat_count_field ?? null;

  // 1. Household-level answers (questions that are not asked once per camper).
  for (const [key, value] of Object.entries(onFile.imported ?? {})) {
    if (!byKey.get(key)?.repeat_count_field) put(key, value);
  }
  for (const [key, value] of Object.entries(onFile.lastAnswers ?? {})) {
    if (key === countKeyOf || parseRepeatKey(key) || byKey.get(key)?.repeat_count_field) continue;
    put(key, value);
  }

  // 2. The parent and address on file.
  const g = onFile.guardian;
  put(K.guardianFirstName, g.first_name);
  put(K.guardianLastName, g.last_name);
  put(K.guardianEmail, g.email);
  put(K.guardianPhone, g.phone);
  put(K.street, g.street);
  put(K.city, g.city);
  put(K.state, g.state);
  put(K.zip, g.zip);

  // 3. The children, in birth order, each with last year's answers to the per-camper questions.
  const campers = [...onFile.campers].sort((a, b) => String(a.birth_date ?? "").localeCompare(String(b.birth_date ?? "")));
  const firstField = byKey.get(K.camperFirstName);
  if (!firstField || campers.length === 0) return out;
  const countKey = firstField.repeat_count_field ?? null;

  let copies = 1;
  if (countKey) {
    const countField = byKey.get(countKey);
    const options = normalizeOptions(countField?.options).map((o) => Number(optionValue(o))).filter(Number.isFinite);
    const max = options.length ? Math.max(...options) : 10;
    copies = Math.min(campers.length, max, 10);
    if (countField) {
      const fitted = fitAnswer(countField, String(copies));
      if (fitted === undefined) return out;
      out[countKey] = fitted;
    }
  }

  // Where each child sat in last year's answers, matched by name.
  const lastIndex = new Map<string, number>();
  const last = onFile.lastAnswers ?? {};
  for (const key of Object.keys(last)) {
    const repeat = parseRepeatKey(key);
    if (repeat?.base !== K.camperFirstName) continue;
    lastIndex.set(nameKey(last[key], last[`${K.camperLastName}__${repeat.index}`]), repeat.index);
  }

  for (let n = 1; n <= copies; n += 1) {
    const c = campers[n - 1];
    const keyFor = (base: string) => (countKey ? `${base}__${n}` : base);
    const previous = lastIndex.get(nameKey(c.first_name, c.last_name));
    if (previous !== undefined) {
      for (const field of fields) {
        if (field.repeat_count_field !== countKey || !countKey) continue;
        put(keyFor(field.field_key), last[`${field.field_key}__${previous}`]);
      }
    }
    put(keyFor(K.camperFirstName), c.first_name);
    put(keyFor(K.camperLastName), c.last_name);
    put(keyFor(K.camperGender), c.gender);
    put(keyFor(K.camperBirthDate), c.birth_date);
  }
  return out;
}

/** How many questions came back filled, for the welcome line. */
export function countFilled(answers: FormAnswers): number {
  return Object.values(answers).filter((v) => !blank(v)).length;
}
