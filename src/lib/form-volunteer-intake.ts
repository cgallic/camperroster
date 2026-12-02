import { AUDIENCE_LABELS, type AnswerValue, type FormAnswers, type FormAudience } from "./forms.ts";

/**
 * The contract between an admin-built volunteer form and staff_applications,
 * the same idea as FAMILY_INTAKE_KEYS: a form that asks these questions under
 * these keys also becomes a volunteer application the office can review,
 * reference-check and sign in at meetings. A form missing any required key is
 * stored as a response only, exactly as before.
 */
export const VOLUNTEER_INTAKE_KEYS = {
  firstName: "volunteer_first_name",
  lastName: "volunteer_last_name",
  email: "volunteer_email",
  phone: "volunteer_phone",
  birthDate: "date_of_birth",
  /** Optional: Camp Hope's first-choice service area becomes the role applied for. */
  serviceArea: "please_select_your_preferred_area_of_service",
  /** Optional: free-text reference and comments land in the application notes. */
  reference: "adult_reference",
  comments: "special_comments_or_requests",
} as const;

const VOLUNTEER_AUDIENCES: FormAudience[] = ["new_adult", "returning_adult", "teen_volunteer"];

export function isVolunteerAudience(audience: FormAudience | string): boolean {
  return VOLUNTEER_AUDIENCES.includes(audience as FormAudience);
}

function text(value: AnswerValue | undefined): string {
  if (Array.isArray(value)) return value.join(", ").trim();
  if (value === null || value === undefined || typeof value === "boolean") return "";
  return String(value).trim();
}

export type VolunteerApplication = {
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  birth_date: string;
  role_applied: string;
  experience_notes: string | null;
};

/**
 * The staff_applications row for a validated volunteer submission, or null
 * when the form does not carry the required keys (it is then only stored).
 */
export function buildVolunteerApplication(audience: FormAudience, answers: FormAnswers): VolunteerApplication | null {
  const K = VOLUNTEER_INTAKE_KEYS;
  const first = text(answers[K.firstName]);
  const last = text(answers[K.lastName]);
  const email = text(answers[K.email]).toLowerCase();
  const phone = text(answers[K.phone]);
  const birth = text(answers[K.birthDate]).slice(0, 10);
  if (!first || !last || !email || !phone || !/^\d{4}-\d{2}-\d{2}$/.test(birth)) return null;

  const audienceLabel = AUDIENCE_LABELS[audience] ?? "Volunteer";
  const area = text(answers[K.serviceArea]);
  const notes = [
    text(answers[K.reference]) && `Reference: ${text(answers[K.reference])}`,
    text(answers[K.comments]) && `Comments: ${text(answers[K.comments])}`,
  ].filter(Boolean);

  return {
    first_name: first,
    last_name: last,
    email,
    phone,
    birth_date: birth,
    role_applied: area ? `${audienceLabel}: ${area}` : audienceLabel,
    experience_notes: notes.length ? notes.join("\n\n") : null,
  };
}

/**
 * Reference answers become a staff_references row, the same row the legacy
 * /api/volunteer intake writes, so the reference queue and triage see form
 * applicants too. A form can ask for the reference in separate questions
 * (REFERENCE_KEYS, the legacy payload names) or, like Camp Hope's adult
 * forms, in one free-text "Adult Reference" box that is parsed here.
 */
export const REFERENCE_KEYS = {
  name: "reference_name",
  relationship: "reference_relationship",
  phone: "reference_phone",
  email: "reference_email",
  /** Camp Hope's single textarea: name, phone/cell, email and relationship. */
  freeText: VOLUNTEER_INTAKE_KEYS.reference,
} as const;

export type VolunteerReference = {
  reference_name: string;
  relationship: string;
  phone: string;
  email: string | null;
};

/** The column is NOT NULL; this is what the office sees when nobody said. */
export const RELATIONSHIP_NOT_STATED = "Not stated";

const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
// A ten-digit number in any common punctuation, or a seven-digit local one.
const PHONE_RE = /(?:\+?1[\s.-]?)?(?:\(\d{3}\)|\b\d{3})[\s.-]?\d{3}[\s.-]?\d{4}\b|\b\d{3}[\s.-]\d{4}\b/;
const CONTACT_LABEL_RE = /\b(?:phone|cell(?:\s*phone)?|mobile|tel(?:ephone)?|ph|e-?mail)\b\s*(?:#|no\.?|number)?\s*[:#-]?/gi;

function takeLabelled(rest: string, label: RegExp): [string, string] {
  const match = rest.match(label);
  if (!match) return ["", rest];
  return [match[1].trim(), rest.replace(match[0], "\n")];
}

function tidy(segment: string): string {
  return segment
    .replace(/^[\s\-–—:,]+|[\s\-–—:,]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Best-effort split of a free-text reference ("Fr. Tom Lee, 555-201-0101,
 * tom@parish.org, parish priest"). The email and phone are found by shape,
 * "Name:" / "Relationship:" labels win when present, and otherwise the first
 * remaining piece is the name and the rest the relationship. Null when no
 * name or no way to contact them can be found; the raw text still lands in
 * the application notes either way.
 */
export function parseReferenceText(raw: string): VolunteerReference | null {
  let rest = raw.trim();
  if (!rest) return null;

  const email = rest.match(EMAIL_RE)?.[0] ?? "";
  if (email) rest = rest.replace(email, "\n");
  const phone = rest.match(PHONE_RE)?.[0]?.trim() ?? "";
  if (phone) rest = rest.replace(phone, "\n");

  let labelledName: string;
  let labelledRelationship: string;
  [labelledName, rest] = takeLabelled(rest, /\bname\s*[:-]\s*([^\n,;|]+)/i);
  [labelledRelationship, rest] = takeLabelled(rest, /\b(?:nature of (?:the )?)?relation(?:ship)?\s*[:-]\s*([^\n,;|]+)/i);
  rest = rest.replace(CONTACT_LABEL_RE, "\n");

  const segments = rest
    .split(/[\n,;|]+|\s+[-–—]\s+/)
    .map(tidy)
    .filter((s) => /[a-z]/i.test(s));

  let name = tidy(labelledName) || segments.shift() || "";
  let relationship = tidy(labelledRelationship) || segments.join(", ");

  // "Jane Doe (youth minister)"
  const aside = name.match(/^(.*?)\s*\(([^)]+)\)\s*$/);
  if (aside) {
    name = tidy(aside[1]);
    if (!relationship) relationship = tidy(aside[2]);
  }

  if (!name || name.length > 120 || (!phone && !email)) return null;
  return {
    reference_name: name,
    relationship: relationship.slice(0, 200) || RELATIONSHIP_NOT_STATED,
    phone,
    email: email ? email.toLowerCase() : null,
  };
}

/**
 * The staff_references row for a volunteer submission, or null when the form
 * asks no reference questions (Camp Hope's teen form collects a paper
 * recommendation instead) or the answer cannot be read as a reference.
 */
export function buildVolunteerReference(answers: FormAnswers): VolunteerReference | null {
  const K = REFERENCE_KEYS;
  const name = text(answers[K.name]);
  const phone = text(answers[K.phone]);
  const email = text(answers[K.email]).toLowerCase();
  if (name && (phone || email)) {
    return {
      reference_name: name,
      relationship: text(answers[K.relationship]) || RELATIONSHIP_NOT_STATED,
      phone,
      email: email || null,
    };
  }
  return parseReferenceText(text(answers[K.freeText]));
}
