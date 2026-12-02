/**
 * Prior-year volunteers imported "on file" carry this status. They have not
 * applied for the current season, so current counts and lists leave them out.
 */
export const PAST_VOLUNTEER_STATUS = "past_volunteer";

/**
 * PostgREST `.or()` filter for current volunteer applications. A plain
 * `.neq("status", ...)` would also drop rows whose status is NULL.
 */
export const CURRENT_VOLUNTEER_FILTER = `status.is.null,status.neq.${PAST_VOLUNTEER_STATUS}`;

export type IntakeKind = "registrations" | "volunteers" | "custom";

export interface RegistrationIntakeRow {
  id: string;
  camperName: string;
  guardianName: string;
  guardianEmail: string;
  guardianPhone: string;
  sessionName: string;
  status: string;
  paymentPlan: string;
  submittedAt: string;
}

export interface VolunteerIntakeRow {
  id: string;
  applicantName: string;
  email: string;
  phone: string;
  role: string;
  status: string;
  backgroundStatus: string;
  submittedAt: string;
}

export interface CustomIntakeRow {
  id: string;
  formTitle: string;
  audience: string;
  submittedAt: string;
  answers: Array<{ label: string; value: string }>;
}

export function humanizeIntakeValue(value: unknown): string {
  if (value === null || value === undefined || value === "") return "Not answered";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (Array.isArray(value)) return value.map(humanizeIntakeValue).join(", ");
  if (typeof value === "object") return JSON.stringify(value);
  // A drawn signature is stored as an image; its base64 is not something to read.
  if (typeof value === "string" && value.startsWith("data:image/")) return "Signed (drawn signature)";
  return String(value);
}

export function searchableAnswerText(answers: CustomIntakeRow["answers"]): string {
  return answers.map((answer) => `${answer.label} ${answer.value}`).join(" ");
}

export function matchesIntakeSearch(values: unknown[], query: string): boolean {
  const needle = query.trim().toLocaleLowerCase();
  if (!needle) return true;
  return values.some((value) => String(value ?? "").toLocaleLowerCase().includes(needle));
}

