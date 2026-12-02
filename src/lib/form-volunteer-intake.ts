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
