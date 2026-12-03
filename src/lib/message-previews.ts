import { composeMessage, STANDARD_TEMPLATES, unresolvedKeys } from "./email.ts";
import { buildConfirmationMessages } from "./form-confirmation.ts";
import { buildBalanceReminder, buildDocumentsReminder, buildPaymentReceipt, checkPaymentText } from "./family-payments.ts";
import { templateSpec, unknownPlaceholders, type TemplateText } from "./message-templates.ts";

/**
 * Each editable automatic message rendered with example people, the way a
 * family or volunteer would read it, so leadership can approve the wording
 * before saving it. Server-only (it reaches the mail module); nothing sends.
 */

export type PreviewContext = { campName: string; contactEmail: string | null };

export type MessagePreview = {
  subject: string;
  body: string;
  /** {{placeholders}} left unfilled, which would reach the reader as typed. */
  unfilled: string[];
};

const SAMPLE_PAY_URL = "https://example.com/pay/(their private link)";
const SAMPLE_UPLOAD_URL = "https://example.com/docs/(their private link)";

/** `template` null renders the standard wording the app sends today. */
export function previewMessage(code: string, template: TemplateText | null, ctx: PreviewContext): MessagePreview | null {
  const { campName, contactEmail } = ctx;
  const spec = templateSpec(code);
  if (!spec) return null;

  let out: TemplateText;
  if (code.startsWith("form_received")) {
    const family = code === "form_received" || code === "form_received_family";
    const formTitle = code === "form_received_adult" ? "Adult Volunteer Application" : code === "form_received_teen" ? "Teen Volunteer Application" : "Camper Registration";
    const [receipt] = buildConfirmationMessages({
      campName,
      directorEmail: null,
      formTitle,
      fields: [{ field_key: "email", field_type: "email", display_order: 1 }],
      answers: { email: "parent@example.com" },
      payment: family
        ? { balanceCents: 45000, onlinePayment: true, payUrl: SAMPLE_PAY_URL, checkInstructions: checkPaymentText(campName, null) }
        : null,
      uploadLinks: family ? [{ camperName: "Sam Smith", url: SAMPLE_UPLOAD_URL }] : undefined,
      receiptTemplate: template,
    });
    out = receipt;
  } else if (code === "volunteer_accepted_adult" || code === "volunteer_accepted_teen") {
    const standard = STANDARD_TEMPLATES.find((t) => t.code === code);
    if (!standard) return null;
    const composed = composeMessage(template ?? standard, { first_name: "Jordan", camp_name: campName });
    return { subject: composed.subject, body: composed.body, unfilled: composed.unresolved };
  } else if (code === "balance_reminder") {
    out = buildBalanceReminder({
      campName,
      householdName: "Smith Family",
      camperNames: ["Sam Smith"],
      balanceCents: 25000,
      nextDueOn: "2027-05-01",
      onlinePayment: true,
      payUrl: SAMPLE_PAY_URL,
      checkInstructions: checkPaymentText(campName, null),
      contactEmail,
      template,
    });
  } else if (code === "documents_reminder") {
    out = buildDocumentsReminder({
      campName,
      householdName: "Smith Family",
      campers: [{ name: "Sam Smith", missing: ["Medical form", "Insurance card"], uploadUrl: SAMPLE_UPLOAD_URL }],
      formsDueOn: "2027-06-01",
      contactEmail,
      template,
    });
  } else if (code === "payment_receipt") {
    out = buildPaymentReceipt({
      campName,
      householdName: "Smith Family",
      amountCents: 10000,
      camperNames: ["Sam Smith"],
      balanceCents: 15000,
      payUrl: SAMPLE_PAY_URL,
      template,
    });
  } else {
    return null;
  }

  const unfilled = template
    ? unknownPlaceholders(`${template.subject}\n${template.body}`, spec.placeholders.map((p) => p.key))
    : unresolvedKeys(`${out.subject}\n${out.body}`);
  return { subject: out.subject, body: out.body, unfilled };
}
