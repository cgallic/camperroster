/* eslint-disable @typescript-eslint/no-explicit-any */

/**
 * Camp-editable wording for the automatic messages that used to be written
 * into the app (balance reminder, missing documents reminder, payment receipt)
 * and the per-audience "form received" receipts.
 *
 * The wording lives in email_templates (camp_id, code) like every other
 * letter. When a camp has not saved its own copy, callers keep using the
 * wording built in code, so nothing changes until someone edits it.
 *
 * Pure functions only: no database client is created here and nothing sends.
 */

export type TemplateText = { subject: string; body: string };

const PLACEHOLDER = /\{\{\s*([a-zA-Z0-9_.]+)\s*\}\}/g;

/**
 * Fills the placeholders this message knows about, blanks included, and
 * leaves any other {{key}} visible. One pass, so text put in by a value is
 * never read as a placeholder itself.
 */
export function fillTemplate(text: string, values: Record<string, string>): string {
  return text.replace(PLACEHOLDER, (whole, key: string) =>
    Object.prototype.hasOwnProperty.call(values, key) ? values[key] : whole,
  );
}

/** Placeholders in the text that this message does not fill in. */
export function unknownPlaceholders(text: string, known: readonly string[]): string[] {
  const allowed = new Set(known);
  return [...new Set([...text.matchAll(PLACEHOLDER)].map((m) => m[1]))].filter((k) => !allowed.has(k));
}

function hasPlaceholder(text: string, key: string): boolean {
  return new RegExp(`\\{\\{\\s*${key.replace(/\./g, "\\.")}\\s*\\}\\}`).test(text);
}

/** No trailing spaces, at most one blank line in a row, nothing dangling at either end. */
export function tidyBody(body: string): string {
  return body
    .split("\n")
    .map((line) => line.replace(/[ \t]+$/, ""))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/**
 * The camp's wording with the values in. A required block (a pay link, the
 * list of missing forms) that the camp's text leaves out is added at the end,
 * so a family is never sent a reminder without the part they need.
 */
export function composeAutomaticMessage(
  template: TemplateText,
  values: Record<string, string>,
  required: readonly string[] = [],
): TemplateText {
  let body = template.body;
  for (const key of required) {
    if (values[key] && !hasPlaceholder(body, key)) body = `${body}\n\n{{${key}}}`;
  }
  return {
    subject: fillTemplate(template.subject, values).replace(/\s+/g, " ").trim(),
    body: tidyBody(fillTemplate(body, values)),
  };
}

// ---------------------------------------------------------------------------
// The editable messages
// ---------------------------------------------------------------------------

export type Placeholder = { key: string; label: string };

export type TemplateSpec = {
  code: string;
  /** Saved as email_templates.name. */
  name: string;
  placeholders: readonly Placeholder[];
  /** Blocks added at the end when the camp's text leaves them out. */
  required: readonly string[];
  /**
   * True when it sends with no one reading it first, so a save with an
   * unknown {{placeholder}} is refused instead of mailing it to families.
   */
  sendsUnread: boolean;
  /**
   * The text the editor opens with when the camp has none saved. Null means
   * the app's standard letter (STANDARD_TEMPLATES) for this code.
   */
  starter: TemplateText | null;
};

const FORM_RECEIVED_PLACEHOLDERS: Placeholder[] = [
  { key: "camp_name", label: "Camp name" },
  { key: "form_title", label: "Form title" },
  { key: "form_details", label: "Tuition, pay link and upload links, when there are any" },
];

const VOLUNTEER_RECEIVED_STARTER = (who: string): TemplateText => ({
  subject: "{{camp_name}}: we received your application",
  body: `Hi,

Thank you for applying to serve as ${who} at {{camp_name}}. We received your "{{form_title}}" form.

Our leadership team reads every application. Please wait to hear from us. We will email you once a decision is made.

{{form_details}}

{{camp_name}}`,
});

export const BALANCE_REMINDER_STARTER: TemplateText = {
  subject: "{{camp_name}}: a balance is still due",
  body: `Dear {{household_name}},

This is a friendly reminder that {{balance}} is still due for {{camper_names}} at {{camp_name}}. {{next_payment_line}}

{{payment_details}}

If you have paid in the last few days, thank you, and please ignore this note.

If the timing is difficult, write to us at {{contact_email}}. We would rather arrange something than have a family stay away.

{{camp_name}}`,
};

export const DOCUMENTS_REMINDER_STARTER: TemplateText = {
  subject: "{{camp_name}}: paperwork still outstanding",
  body: `Dear {{household_name}},

{{camp_name}} is still waiting on some paperwork:

{{missing_list}}

{{due_line}}

If you have questions or need the forms again, write to {{contact_email}}.

{{camp_name}}`,
};

export const PAYMENT_RECEIPT_STARTER: TemplateText = {
  subject: "{{camp_name}}: payment received, thank you",
  body: `Dear {{household_name}},

Thank you. {{camp_name}} received your payment of {{amount}} for {{camper_names}}.

{{balance_details}}

Keep this email as your receipt.

{{camp_name}}`,
};

export const TEMPLATE_SPECS: readonly TemplateSpec[] = [
  {
    code: "form_received",
    name: "Form received (sent on sign-up)",
    placeholders: FORM_RECEIVED_PLACEHOLDERS,
    required: [],
    sendsUnread: true,
    starter: null,
  },
  {
    code: "form_received_family",
    name: "Form received: families",
    placeholders: FORM_RECEIVED_PLACEHOLDERS,
    required: [],
    sendsUnread: true,
    starter: null,
  },
  {
    code: "form_received_adult",
    name: "Form received: adult volunteers",
    placeholders: FORM_RECEIVED_PLACEHOLDERS,
    required: [],
    sendsUnread: true,
    starter: VOLUNTEER_RECEIVED_STARTER("a volunteer"),
  },
  {
    code: "form_received_teen",
    name: "Form received: teen volunteers",
    placeholders: FORM_RECEIVED_PLACEHOLDERS,
    required: [],
    sendsUnread: true,
    starter: VOLUNTEER_RECEIVED_STARTER("a teen volunteer"),
  },
  {
    code: "volunteer_accepted_adult",
    name: "Volunteer accepted (adult)",
    placeholders: [
      { key: "first_name", label: "Volunteer's first name" },
      { key: "camp_name", label: "Camp name" },
    ],
    required: [],
    // Accept refuses to send while a placeholder is left, so it is checked there.
    sendsUnread: false,
    starter: null,
  },
  {
    code: "volunteer_accepted_teen",
    name: "Volunteer accepted (teen)",
    placeholders: [
      { key: "first_name", label: "Volunteer's first name" },
      { key: "camp_name", label: "Camp name" },
    ],
    required: [],
    sendsUnread: false,
    starter: null,
  },
  {
    code: "balance_reminder",
    name: "Balance reminder",
    placeholders: [
      { key: "household_name", label: "Household name" },
      { key: "camp_name", label: "Camp name" },
      { key: "camper_names", label: "Camper names" },
      { key: "balance", label: "Amount still due" },
      { key: "next_due_on", label: "Next payment date" },
      { key: "next_payment_line", label: "\"The next payment is due on ...\", when there is one" },
      { key: "payment_details", label: "Pay link and check instructions" },
      { key: "contact_email", label: "Camp contact email" },
    ],
    required: ["payment_details"],
    sendsUnread: true,
    starter: BALANCE_REMINDER_STARTER,
  },
  {
    code: "documents_reminder",
    name: "Missing documents reminder",
    placeholders: [
      { key: "household_name", label: "Household name" },
      { key: "camp_name", label: "Camp name" },
      { key: "missing_list", label: "Each camper's missing forms and upload link" },
      { key: "forms_due_on", label: "Forms due date" },
      { key: "due_line", label: "\"Everything is due by ...\" (or \"was due\" after the date)" },
      { key: "contact_email", label: "Camp contact email" },
    ],
    required: ["missing_list"],
    sendsUnread: true,
    starter: DOCUMENTS_REMINDER_STARTER,
  },
  {
    code: "payment_receipt",
    name: "Payment receipt",
    placeholders: [
      { key: "household_name", label: "Household name" },
      { key: "camp_name", label: "Camp name" },
      { key: "amount", label: "Amount paid" },
      { key: "camper_names", label: "Camper names" },
      { key: "balance_details", label: "Remaining balance and pay link, or paid in full" },
    ],
    required: ["balance_details"],
    sendsUnread: true,
    starter: PAYMENT_RECEIPT_STARTER,
  },
];

export function templateSpec(code: unknown): TemplateSpec | undefined {
  return TEMPLATE_SPECS.find((s) => s.code === code);
}

/** Why a draft cannot be saved, or null when it can. */
export function templateProblem(spec: TemplateSpec, draft: TemplateText): string | null {
  if (!draft.subject.trim()) return "Add a subject.";
  if (!draft.body.trim()) return "Add the message text.";
  if (!spec.sendsUnread) return null;
  const unknown = unknownPlaceholders(`${draft.subject}\n${draft.body}`, spec.placeholders.map((p) => p.key));
  if (unknown.length === 0) return null;
  return `This message sends without anyone reading it first, so it cannot use ${unknown
    .map((k) => `{{${k}}}`)
    .join(", ")}. Use only the placeholders listed.`;
}

// ---------------------------------------------------------------------------
// Per-audience form receipts
// ---------------------------------------------------------------------------

export type ReceiptAudience = "family" | "adult" | "teen";

export function receiptAudience(formAudience: string | null | undefined): ReceiptAudience | null {
  switch (formAudience) {
    case "new_family":
    case "returning_family":
      return "family";
    case "new_adult":
    case "returning_adult":
      return "adult";
    case "teen_volunteer":
      return "teen";
    default:
      return null;
  }
}

/** Template codes to try for a form's receipt, most specific first. */
export function formReceivedCodes(formAudience: string | null | undefined): string[] {
  const audience = receiptAudience(formAudience);
  return audience ? [`form_received_${audience}`, "form_received"] : ["form_received"];
}

/** The first code in `codes` with a usable stored template, or null for the shipped wording. */
export function pickTemplate<T extends { code: string; subject?: string | null; body?: string | null }>(
  rows: readonly T[] | null | undefined,
  codes: readonly string[],
): (T & TemplateText) | null {
  for (const code of codes) {
    const row = (rows ?? []).find((r) => r.code === code);
    if (row && row.subject?.trim() && row.body?.trim()) return row as T & TemplateText;
  }
  return null;
}

/**
 * The camp's stored wording for the first of `codes` it has. Any read error
 * (or a missing table) means the shipped wording, never a failed send.
 */
export async function loadCampTemplate(db: any, campId: string, codes: readonly string[]): Promise<TemplateText | null> {
  try {
    const { data, error } = await db
      .from("email_templates")
      .select("code, subject, body")
      .eq("camp_id", campId)
      .in("code", [...codes]);
    if (error) return null;
    const row = pickTemplate(data as { code: string; subject: string; body: string }[], codes);
    return row ? { subject: row.subject, body: row.body } : null;
  } catch {
    return null;
  }
}
