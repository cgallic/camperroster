import { isValidEmail } from "./formContracts.ts";
import type { FormAnswers, FormField } from "./forms.ts";
import { renderTemplate, STANDARD_TEMPLATES, type EmailTemplate, type Recipient } from "./email.ts";
import { formatCents } from "./pricing.ts";
import { isAutomaticMessageOn, loadAutomaticMessageSettings } from "./automatic-messages.ts";
import { UNDER_REVIEW_RECEIPT_LINE } from "./camper-review.ts";
import { formReceivedCodes, loadCampTemplate } from "./message-templates.ts";

/**
 * What goes out after a public form is submitted: a receipt to the person who
 * filled it in, and an alert to the camp's director address so a submission
 * is never sitting unseen in a table.
 *
 * Both are queued as already-approved outgoing_messages, so they leave through
 * the same dispatch cron and SMTP path as every other camp email and show up
 * in the mail history. Nothing here talks to SMTP directly.
 */

/** What the family owes after a household form, and how they can pay it. */
export type ConfirmationPayment = {
  balanceCents: number;
  onlinePayment: boolean;
  /** Absolute link to the invoice's public pay page. */
  payUrl: string | null;
  checkInstructions: string;
};

export type ConfirmationInput = {
  campName: string;
  directorEmail: string | null;
  /** Copied openly on the director alert. */
  directorCcEmails?: string[] | null;
  payment?: ConfirmationPayment | null;
  formTitle: string;
  fields: Pick<FormField, "field_key" | "field_type" | "display_order">[];
  answers: FormAnswers;
  /** Per-camper document upload links, when the form created registrations. */
  uploadLinks?: DocumentUploadLink[];
  /** The camp's "form_received" template, or null for the default wording. */
  receiptTemplate?: Pick<EmailTemplate, "subject" | "body"> | null;
  /** False when switched off in Camp settings > Automatic messages. */
  sendReceipt?: boolean;
  sendDirectorAlert?: boolean;
  /** A camper was held for leadership review: the receipt says so. */
  underReview?: boolean;
  /** First name for the greeting ("Hello Dana,"); the plain "Hello," without one. */
  greetingName?: string | null;
  /** First names of campers who went on the waitlist because their cabin is full. */
  waitlistedCampers?: string[];
  /** True when every camper on the form is on the waitlist: no tuition is asked for yet. */
  everyoneWaitlisted?: boolean;
};

export const FORM_RECEIVED_TEMPLATE_CODE = "form_received";

export function defaultFormReceivedTemplate(): EmailTemplate {
  const template = STANDARD_TEMPLATES.find((t) => t.code === FORM_RECEIVED_TEMPLATE_CODE);
  if (!template) throw new Error(`Missing standard template ${FORM_RECEIVED_TEMPLATE_CODE}`);
  return template;
}

/**
 * The family's receipt from the camp's template. {{form_details}} becomes the
 * tuition, pay link and upload link lines, or vanishes with the blank lines
 * before it when there are none. A template without it gets them at the end,
 * so a family is never left without its pay or upload link.
 */
export function composeFormReceived(
  template: Pick<EmailTemplate, "subject" | "body"> | null | undefined,
  values: { campName: string; formTitle: string; detailLines: string[]; greetingName?: string | null },
): { subject: string; body: string } {
  const t = template ?? defaultFormReceivedTemplate();
  const merge = { camp_name: values.campName, form_title: values.formTitle };
  // Merge first, so nothing in the inserted lines is ever read as a placeholder.
  let body = greet(renderTemplate(t.body, merge), values.greetingName);
  const details = values.detailLines.join("\n");
  const slot = /\n*\{\{\s*form_details\s*\}\}/;
  if (slot.test(body)) {
    body = body.replace(slot, () => (details ? `\n${details}` : ""));
  } else if (details) {
    body = `${body}\n${details}`;
  }
  return { subject: renderTemplate(t.subject, merge), body };
}

/**
 * Puts the name into a bare opening greeting: "Hello," becomes "Hello Dana,".
 * Any other opening line is the camp's own wording and is left alone.
 */
export function greet(body: string, name: string | null | undefined): string {
  const first = (name ?? "").trim();
  if (!first) return body;
  return body.replace(/^(Hello|Hi|Dear)\s*,/, (_m, word: string) => `${word} ${first},`);
}

/** The receipt lines for campers placed on the waitlist. Empty when there are none. */
export function waitlistLines(names: string[] | undefined, everyoneWaitlisted: boolean): string[] {
  const list = (names ?? []).map((n) => n.trim()).filter(Boolean);
  if (list.length === 0) return [];
  const who =
    list.length === 1
      ? `${list[0]} is on the waitlist. The cabin for that grade is full right now.`
      : `${list.slice(0, -1).join(", ")} and ${list[list.length - 1]} are on the waitlist. The cabins for their grades are full right now.`;
  return [
    "",
    who,
    "We will email you if a spot opens.",
    everyoneWaitlisted
      ? "You don't need to pay anything yet. Tuition is due only once a spot opens."
      : "The tuition below counts every camper on this form. Contact the camp office about tuition for a camper on the waitlist.",
  ];
}

export type DocumentUploadLink = { camperName: string; url: string };

/**
 * The receipt paragraph that hands a family their document upload link(s).
 * Empty when there are none, so a form that made no registration reads as before.
 */
export function documentUploadLinkLines(links: DocumentUploadLink[] | undefined): string[] {
  if (!links || links.length === 0) return [];
  if (links.length === 1) {
    return [
      "",
      `Upload ${links[0].camperName}'s camp documents (medical forms, insurance card and the rest) here:`,
      links[0].url,
      "",
      "This link is private to your family. Please don't share it.",
    ];
  }
  return [
    "",
    "Upload each camper's camp documents (medical forms, insurance card and the rest) here:",
    ...links.map((l) => `${l.camperName}: ${l.url}`),
    "",
    "These links are private to your family. Please don't share them.",
  ];
}

export type QueuedMessage = {
  subject: string;
  body: string;
  audience_label: string;
  recipients: Recipient[];
};

/** The first email answer on the form, in the order the form asks for it. */
export function submitterEmail(input: Pick<ConfirmationInput, "fields" | "answers">): string | null {
  const ordered = [...input.fields].sort((a, b) => a.display_order - b.display_order);
  for (const field of ordered) {
    if (field.field_type !== "email") continue;
    const value = input.answers[field.field_key];
    if (typeof value === "string" && isValidEmail(value.trim())) return value.trim();
  }
  return null;
}

export function buildConfirmationMessages(input: ConfirmationInput): QueuedMessage[] {
  const messages: QueuedMessage[] = [];
  const email = submitterEmail(input);

  if (email && input.sendReceipt !== false) {
    const receipt = composeFormReceived(input.receiptTemplate, {
      campName: input.campName,
      formTitle: input.formTitle,
      greetingName: input.greetingName,
      detailLines: [
        ...(input.underReview ? ["", UNDER_REVIEW_RECEIPT_LINE] : []),
        ...waitlistLines(input.waitlistedCampers, input.everyoneWaitlisted === true),
        ...(input.everyoneWaitlisted ? [] : paymentLines(input.payment)),
        ...documentUploadLinkLines(input.uploadLinks),
      ],
    });
    messages.push({
      subject: receipt.subject,
      body: receipt.body,
      audience_label: "Form confirmation",
      recipients: [{ email, context: input.formTitle }],
    });
  }

  const office = input.directorEmail?.trim();
  if (office && isValidEmail(office) && input.sendDirectorAlert !== false) {
    messages.push({
      subject: `New submission: ${input.formTitle}`,
      body: [
        `A new "${input.formTitle}" form was submitted${email ? ` by ${email}` : ""}.`,
        ...(input.underReview ? ["", "It has flagged answers, so the camper is waiting for Accept in Current Intake."] : []),
        "",
        "Open the director portal to review it.",
      ].join("\n"),
      audience_label: "New form submission",
      recipients: [
        { email: office, context: "Camp director address" },
        ...ccRecipients(input.directorCcEmails, office),
      ],
    });
  }

  return messages;
}

function paymentLines(payment: ConfirmationPayment | null | undefined): string[] {
  if (!payment || payment.balanceCents <= 0) return [];
  const lines = ["", `Tuition due: ${formatCents(payment.balanceCents)}.`];
  if (payment.onlinePayment && payment.payUrl) {
    lines.push(`You can see your invoice and pay online at ${payment.payUrl}`, "", payment.checkInstructions);
  } else {
    lines.push(payment.checkInstructions);
  }
  return lines;
}

/** Valid, de-duplicated CC addresses, never repeating the director's own. */
export function ccRecipients(cc: string[] | null | undefined, director: string): Recipient[] {
  const seen = new Set([director.toLowerCase()]);
  const out: Recipient[] = [];
  for (const raw of cc ?? []) {
    const email = raw?.trim();
    if (!email || !isValidEmail(email) || seen.has(email.toLowerCase())) continue;
    seen.add(email.toLowerCase());
    out.push({ email, context: "Director CC", cc: true });
  }
  return out;
}

/**
 * Queues the messages for the next dispatch run. A failure here is logged and
 * swallowed: the submission is already saved, and the family must not be told
 * it failed because an email could not be queued.
 */
export async function queueConfirmationMessages(
  db: any,
  campId: string,
  formId: string,
  fields: ConfirmationInput["fields"],
  answers: FormAnswers,
  uploadLinks?: DocumentUploadLink[],
  payment: ConfirmationPayment | null = null,
  underReview = false,
  family: Pick<ConfirmationInput, "greetingName" | "waitlistedCampers" | "everyoneWaitlisted"> = {},
): Promise<void> {
  try {
    const [{ data: camp }, { data: form }, { data: cc }, switches] = await Promise.all([
      db.from("camps").select("name, director_email").eq("id", campId).maybeSingle(),
      db.from("form_definitions").select("title, period_id").eq("id", formId).maybeSingle(),
      // Read on its own so a database without the CC column still sends the
      // confirmation and the alert, just without the copies.
      db.from("camps").select("director_cc_emails").eq("id", campId).maybeSingle(),
      loadAutomaticMessageSettings(db, campId),
    ]);
    if (!camp) return;

    // Families, adult volunteers and teen volunteers can each have their own
    // receipt; without one, the camp-wide "form_received", then the default.
    const { data: period } = form?.period_id
      ? await db.from("registration_periods").select("audience").eq("id", form.period_id).maybeSingle()
      : { data: null };
    const template = await loadCampTemplate(db, campId, formReceivedCodes(period?.audience));

    const messages = buildConfirmationMessages({
      campName: camp.name,
      directorEmail: camp.director_email ?? null,
      directorCcEmails: cc?.director_cc_emails ?? null,
      payment,
      formTitle: form?.title ?? "registration",
      fields,
      answers,
      uploadLinks,
      receiptTemplate: template,
      sendReceipt: isAutomaticMessageOn(switches, "form_confirmation"),
      sendDirectorAlert: isAutomaticMessageOn(switches, "form_director_alert"),
      underReview,
      ...family,
    });
    if (messages.length === 0) return;

    const now = new Date().toISOString();
    const { error } = await db.from("outgoing_messages").insert(
      messages.map((m) => ({
        camp_id: campId,
        subject: m.subject,
        body: m.body,
        audience_label: m.audience_label,
        recipients: m.recipients,
        source_view: "form_submission",
        scheduled_for: now,
        status: "approved",
        approved_at: now,
      }))
    );
    if (error) console.error("Could not queue form confirmation:", error.message);
  } catch (err) {
    console.error("Could not queue form confirmation:", err);
  }
}
