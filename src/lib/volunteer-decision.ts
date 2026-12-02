import { composeMessage, STANDARD_TEMPLATES, type EmailTemplate, type Recipient } from "./email.ts";
import { ccRecipients } from "./form-confirmation.ts";
import { isValidEmail } from "./formContracts.ts";
import { AUDIENCE_LABELS } from "./forms.ts";
import { PAST_VOLUNTEER_STATUS } from "./intake.ts";
import { ageOnDate } from "./operations.ts";

/**
 * Accepting or not accepting a volunteer application.
 *
 * Accepting sends the volunteer their next steps at once: the director's click
 * is the human approval the mail queue asks for. Not accepted only records the
 * decision; nothing is sent.
 *
 * Pure functions only, so the rules and the wording can be tested without a
 * database. The route in /api/admin/volunteers/[id]/decision does the writes.
 */

export const VOLUNTEER_DECISIONS = ["accepted", "not_accepted"] as const;
export type VolunteerDecision = (typeof VOLUNTEER_DECISIONS)[number];

export type VolunteerAudience = "adult" | "teen";

export const VOLUNTEER_ACCEPTED_TEMPLATE_CODES: Record<VolunteerAudience, string> = {
  adult: "volunteer_accepted_adult",
  teen: "volunteer_accepted_teen",
};

/** Why this decision cannot be recorded, or null when it can. */
export function decisionError(currentStatus: string | null | undefined, decision: VolunteerDecision): string | null {
  if (currentStatus === PAST_VOLUNTEER_STATUS) {
    return "This person is on file from a past season. They need to apply for this season first.";
  }
  if (currentStatus === decision) {
    return decision === "accepted"
      ? "Already accepted. Their email went out then."
      : "Already marked not accepted.";
  }
  return null;
}

/**
 * Teen or adult. The teen form labels the role "Teen Volunteer: ..."; any
 * other application counts as teen when the applicant is under 18 today.
 * Without a usable birth date we assume adult, the stricter list of steps.
 */
export function volunteerAudience(
  app: { role_applied?: string | null; birth_date?: string | null },
  today = new Date(),
): VolunteerAudience {
  if ((app.role_applied ?? "").startsWith(AUDIENCE_LABELS.teen_volunteer)) return "teen";
  const age = ageOnDate(app.birth_date ?? null, today);
  return age !== null && age < 18 ? "teen" : "adult";
}

export function defaultAcceptanceTemplate(audience: VolunteerAudience): EmailTemplate {
  const code = VOLUNTEER_ACCEPTED_TEMPLATE_CODES[audience];
  const template = STANDARD_TEMPLATES.find((t) => t.code === code);
  if (!template) throw new Error(`Missing standard template ${code}`);
  return template;
}

export type AcceptanceEmailInput = {
  audience: VolunteerAudience;
  /** The camp's saved template, or null to use the default wording. */
  template: Pick<EmailTemplate, "subject" | "body"> | null;
  campName: string;
  firstName: string;
  lastName?: string | null;
  email: string;
  directorEmail: string | null;
  directorCcEmails?: string[] | null;
};

export type AcceptanceEmail = {
  subject: string;
  body: string;
  /** Placeholders still in the text. The email is not sent while any remain. */
  unresolved: string[];
  recipients: Recipient[];
  /** Plain-language reasons the email cannot be sent yet. Empty when it can. */
  problems: string[];
};

/**
 * The acceptance email exactly as it will go out. The volunteer is the main
 * recipient; the director address is copied and gets the replies, the same
 * way the director's own alerts are copied.
 */
export function buildAcceptanceEmail(input: AcceptanceEmailInput): AcceptanceEmail {
  const template = input.template ?? defaultAcceptanceTemplate(input.audience);
  const composed = composeMessage(template, { first_name: input.firstName.trim(), camp_name: input.campName });

  const email = input.email.trim();
  const recipients: Recipient[] = [];
  const problems: string[] = [];
  if (email && isValidEmail(email)) {
    const name = [input.firstName, input.lastName].filter(Boolean).join(" ").trim();
    recipients.push({ email, name: name || null, context: "Accepted volunteer" });
  } else {
    problems.push("This application has no valid email address.");
  }

  const director = input.directorEmail?.trim();
  if (director && isValidEmail(director)) {
    recipients.push({ email: director, context: "Camp director address", cc: true, replyTo: true });
    recipients.push(...ccRecipients(input.directorCcEmails, director));
  }

  if (composed.unresolved.length > 0) {
    problems.push(
      `The template still has ${composed.unresolved.map((k) => `{{${k}}}`).join(", ")}. ` +
        "Replace it with your camp's own text in Mail > Templates.",
    );
  }

  return { subject: composed.subject, body: composed.body, unresolved: composed.unresolved, recipients, problems };
}
