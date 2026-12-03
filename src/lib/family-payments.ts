import { isValidEmail } from "./formContracts.ts";
import { formatCents } from "./pricing.ts";
import type { Recipient } from "./email.ts";
import { composeAutomaticMessage, type TemplateText } from "./message-templates.ts";

/**
 * What a family without a portal login sees and receives about money: the
 * public pay page behind an invoice's `pay_token`, the receipt after a card
 * payment, and the reminders staff send by hand from the finance and
 * documents pages.
 *
 * Pure functions only, so the wording and the recipient lists can be tested
 * without a database. Nothing here sends anything; callers queue the result
 * as outgoing_messages and the mail dispatch cron posts it.
 */

/** `family_invoices.pay_token`: 64 lowercase hex characters (two random UUIDs). */
export function isPayToken(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{64}$/.test(value);
}

export function payPagePath(token: string): string {
  return `/pay/${token}`;
}

export function payPageUrl(base: string, token: string): string {
  return `${base.replace(/\/+$/, "")}${payPagePath(token)}`;
}

/**
 * Where Stripe sends the family afterwards. A portal user goes back to the
 * portal they started from; anyone else (form intake, a link in an email)
 * goes to the invoice's own pay page, which they can open without signing in.
 */
export function checkoutReturnUrls(
  base: string,
  opts: { payToken: string | null; viaPortal: boolean },
): { successUrl: string; cancelUrl: string } {
  const root = base.replace(/\/+$/, "");
  if (opts.viaPortal || !opts.payToken) {
    return {
      successUrl: `${root}/portal?paid=1&session_id={CHECKOUT_SESSION_ID}`,
      cancelUrl: `${root}/portal?paid=0`,
    };
  }
  const page = payPageUrl(root, opts.payToken);
  return {
    successUrl: `${page}?paid=1&session_id={CHECKOUT_SESSION_ID}`,
    cancelUrl: `${page}?paid=0`,
  };
}

/** The camp's own check instructions, or a plain fallback that invents no address. */
export function checkPaymentText(campName: string, instructions: string | null | undefined): string {
  const own = instructions?.trim();
  if (own) return own;
  return `To pay by check, make it out to "${campName}" with your camper's name in the memo line. The camp office will confirm where to send it.`;
}

/** "Ann", "Ann and Ben", "Ann, Ben and Cy". */
export function joinNames(names: string[]): string {
  const clean = names.map((n) => n.trim()).filter(Boolean);
  if (clean.length <= 1) return clean[0] ?? "";
  return `${clean.slice(0, -1).join(", ")} and ${clean[clean.length - 1]}`;
}

export type CamperName = { preferred_name?: string | null; legal_first_name?: string | null; legal_last_name?: string | null };

export function camperDisplayName(c: CamperName): string {
  const first = c.preferred_name?.trim() || c.legal_first_name?.trim() || "";
  return [first, c.legal_last_name?.trim() ?? ""].filter(Boolean).join(" ");
}

export type ComposedEmail = { subject: string; body: string };

export type ReceiptInput = {
  campName: string;
  householdName: string;
  amountCents: number;
  camperNames: string[];
  balanceCents: number;
  /** Absolute pay-page link, included only while a balance remains. */
  payUrl: string | null;
  /** The camp's own "payment_receipt" wording; null keeps the standard text. */
  template?: TemplateText | null;
};

export function buildPaymentReceipt(input: ReceiptInput): ComposedEmail {
  const campers = joinNames(input.camperNames);
  const balance = Math.max(0, input.balanceCents);
  if (input.template) {
    const details = [balance > 0 ? `Remaining balance: ${formatCents(balance)}` : "Your balance is now paid in full."];
    if (balance > 0 && input.payUrl) details.push("", `You can pay the rest at ${input.payUrl}`);
    return composeAutomaticMessage(
      input.template,
      {
        camp_name: input.campName,
        household_name: input.householdName,
        amount: formatCents(input.amountCents),
        camper_names: campers || "your campers",
        balance_details: details.join("\n"),
      },
      ["balance_details"],
    );
  }
  const lines = [
    `Dear ${input.householdName},`,
    "",
    `Thank you. ${input.campName} received your payment of ${formatCents(input.amountCents)}${campers ? ` for ${campers}` : ""}.`,
    "",
    balance > 0 ? `Remaining balance: ${formatCents(balance)}` : "Your balance is now paid in full.",
  ];
  if (balance > 0 && input.payUrl) {
    lines.push("", `You can pay the rest at ${input.payUrl}`);
  }
  lines.push("", "Keep this email as your receipt.", "", `— ${input.campName}`);
  return { subject: `${input.campName}: payment received, thank you`, body: lines.join("\n") };
}

export type BalanceReminderInput = {
  campName: string;
  householdName: string;
  camperNames: string[];
  balanceCents: number;
  nextDueOn: string | null;
  onlinePayment: boolean;
  payUrl: string | null;
  checkInstructions: string;
  contactEmail: string | null;
  /** The camp's own "balance_reminder" wording; null keeps the standard text. */
  template?: TemplateText | null;
};

export function buildBalanceReminder(input: BalanceReminderInput): ComposedEmail {
  const campers = joinNames(input.camperNames);
  if (input.template) {
    const payment =
      input.onlinePayment && input.payUrl
        ? [`You can see your invoice and pay online at ${input.payUrl}`, "", input.checkInstructions]
        : [input.checkInstructions];
    return composeAutomaticMessage(
      input.template,
      {
        camp_name: input.campName,
        household_name: input.householdName,
        camper_names: campers || "your campers",
        balance: formatCents(input.balanceCents),
        next_due_on: input.nextDueOn ?? "",
        next_payment_line: input.nextDueOn ? `The next payment is due on ${input.nextDueOn}.` : "",
        payment_details: payment.join("\n"),
        contact_email: input.contactEmail || "the camp office",
      },
      ["payment_details"],
    );
  }
  const lines = [
    `Dear ${input.householdName},`,
    "",
    `This is a friendly reminder that ${formatCents(input.balanceCents)} is still due for ${campers || "your campers"} at ${input.campName}${
      input.nextDueOn ? `. The next payment is due on ${input.nextDueOn}` : ""
    }.`,
    "",
  ];
  if (input.onlinePayment && input.payUrl) {
    lines.push(`You can see your invoice and pay online at ${input.payUrl}`, "", input.checkInstructions);
  } else {
    lines.push(input.checkInstructions);
  }
  lines.push("", "If you have paid in the last few days, thank you, and please ignore this note.");
  if (input.contactEmail) {
    lines.push("", `If the timing is difficult, write to us at ${input.contactEmail}. We would rather arrange something than have a family stay away.`);
  }
  lines.push("", `— ${input.campName}`);
  return { subject: `${input.campName}: a balance is still due`, body: lines.join("\n") };
}

export type DocumentsReminderInput = {
  campName: string;
  householdName: string;
  /** One entry per camper with something outstanding. */
  campers: { name: string; missing: string[]; uploadUrl?: string | null }[];
  formsDueOn: string | null;
  contactEmail: string | null;
  /** True once the forms due date has passed: the due line says "were due". */
  overdue?: boolean;
  /** The camp's own "documents_reminder" wording; null keeps the standard text. */
  template?: TemplateText | null;
};

/** The sentence about the forms due date, or "" when the season has none. */
export function documentsDueLine(formsDueOn: string | null, overdue = false): string {
  if (!formsDueOn) return "";
  return overdue
    ? `These were due on ${formsDueOn}. Please send them as soon as you can.`
    : `Everything is due by ${formsDueOn}.`;
}

function missingListLines(campers: DocumentsReminderInput["campers"]): string[] {
  const lines: string[] = [];
  for (const camper of campers) {
    lines.push(`${camper.name}:`);
    for (const item of camper.missing) lines.push(`  - ${item}`);
    if (camper.uploadUrl) lines.push(`  Upload ${camper.name}'s documents here: ${camper.uploadUrl}`);
    lines.push("");
  }
  return lines;
}

export function buildDocumentsReminder(input: DocumentsReminderInput): ComposedEmail {
  const privateNote = input.campers.some((c) => c.uploadUrl)
    ? "Upload links are private to your family. Please don't share them."
    : "";
  if (input.template) {
    return composeAutomaticMessage(
      input.template,
      {
        camp_name: input.campName,
        household_name: input.householdName,
        missing_list: [...missingListLines(input.campers), privateNote].join("\n").trim(),
        forms_due_on: input.formsDueOn ?? "",
        due_line: documentsDueLine(input.formsDueOn, input.overdue),
        contact_email: input.contactEmail || "the camp office",
      },
      ["missing_list"],
    );
  }
  const lines = [`Dear ${input.householdName},`, "", `${input.campName} is still waiting on some paperwork:`, ""];
  lines.push(...missingListLines(input.campers));
  if (input.formsDueOn) lines.push(documentsDueLine(input.formsDueOn, input.overdue), "");
  if (privateNote) lines.push(privateNote, "");
  lines.push(
    input.contactEmail
      ? `If you have questions or need the forms again, write to ${input.contactEmail}.`
      : "If you have questions or need the forms again, contact the camp office.",
    "",
    `— ${input.campName}`,
  );
  return { subject: `${input.campName}: paperwork still outstanding`, body: lines.join("\n") };
}

// ---- Recipient selection -------------------------------------------------------

export type GuardianContact = { email: string | null; first_name?: string | null; last_name?: string | null };

export type ReminderCandidate<T> = {
  familyId: string;
  householdName: string;
  guardians: GuardianContact[];
  /** False drops the family before any address is looked at (paid up, nothing missing). */
  eligible: boolean;
  data: T;
};

export type ReminderSelection<T> = {
  /** One message per household; addresses de-duplicated, invalid ones dropped. */
  families: { familyId: string; householdName: string; recipients: Recipient[]; data: T }[];
  /** Eligible households nobody can be emailed at, so staff can phone them. */
  unreachable: { familyId: string; householdName: string }[];
};

export function selectReminderRecipients<T>(candidates: ReminderCandidate<T>[]): ReminderSelection<T> {
  const families: ReminderSelection<T>["families"] = [];
  const unreachable: ReminderSelection<T>["unreachable"] = [];
  const seenFamilies = new Set<string>();

  for (const c of candidates) {
    if (!c.eligible || seenFamilies.has(c.familyId)) continue;
    seenFamilies.add(c.familyId);

    const seen = new Set<string>();
    const recipients: Recipient[] = [];
    for (const g of c.guardians) {
      const email = g.email?.trim() ?? "";
      if (!email || !isValidEmail(email)) continue;
      const key = email.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      const name = [g.first_name, g.last_name].map((s) => s?.trim()).filter(Boolean).join(" ");
      recipients.push({ email, name: name || null, context: c.householdName });
    }

    if (recipients.length === 0) unreachable.push({ familyId: c.familyId, householdName: c.householdName });
    else families.push({ familyId: c.familyId, householdName: c.householdName, recipients, data: c.data });
  }

  return { families, unreachable };
}
