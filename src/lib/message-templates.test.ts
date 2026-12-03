import { test } from "node:test";
import assert from "node:assert/strict";
import {
  BALANCE_REMINDER_STARTER,
  DOCUMENTS_REMINDER_STARTER,
  PAYMENT_RECEIPT_STARTER,
  composeAutomaticMessage,
  fillTemplate,
  formReceivedCodes,
  loadCampTemplate,
  pickTemplate,
  receiptAudience,
  templateProblem,
  templateSpec,
  unknownPlaceholders,
} from "./message-templates.ts";
import { buildBalanceReminder, buildDocumentsReminder, buildPaymentReceipt } from "./family-payments.ts";
import { composeFormReceived } from "./form-confirmation.ts";

test("known placeholders are filled, blanks included; unknown ones stay visible", () => {
  assert.equal(fillTemplate("Hi {{ name }}{{x}} {{other}}", { name: "Ann", x: "" }), "Hi Ann {{other}}");
  // A value that looks like a placeholder is never filled again.
  assert.equal(fillTemplate("{{a}}", { a: "{{b}}", b: "no" }), "{{b}}");
  assert.deepEqual(unknownPlaceholders("{{a}} {{b}} {{a}} {{c}}", ["a"]), ["b", "c"]);
});

test("a required block the camp's wording leaves out is added at the end", () => {
  const out = composeAutomaticMessage(
    { subject: "{{camp_name}}  news", body: "Dear {{household_name}},\n\n\n\nThanks.  " },
    { camp_name: "Camp Hope", household_name: "Lee", payment_details: "Pay at https://x" },
    ["payment_details"],
  );
  assert.equal(out.subject, "Camp Hope news");
  assert.equal(out.body, "Dear Lee,\n\nThanks.\n\nPay at https://x");

  const placed = composeAutomaticMessage({ subject: "s", body: "A\n\n{{payment_details}}\n\nB" }, { payment_details: "P" }, ["payment_details"]);
  assert.equal(placed.body, "A\n\nP\n\nB");

  // An empty line-value leaves no gap behind.
  const blank = composeAutomaticMessage({ subject: "s", body: "A\n\n{{due_line}}\n\nB" }, { due_line: "" });
  assert.equal(blank.body, "A\n\nB");
});

test("receipts pick the audience's own template, then the camp-wide one, then the default", () => {
  assert.equal(receiptAudience("new_family"), "family");
  assert.equal(receiptAudience("returning_family"), "family");
  assert.equal(receiptAudience("new_adult"), "adult");
  assert.equal(receiptAudience("returning_adult"), "adult");
  assert.equal(receiptAudience("teen_volunteer"), "teen");
  assert.equal(receiptAudience(null), null);
  assert.deepEqual(formReceivedCodes("teen_volunteer"), ["form_received_teen", "form_received"]);
  assert.deepEqual(formReceivedCodes(undefined), ["form_received"]);

  const campWide = { code: "form_received", subject: "Camp", body: "camp-wide" };
  const teen = { code: "form_received_teen", subject: "Teen", body: "wait to hear from us" };
  const adultBlank = { code: "form_received_adult", subject: " ", body: "" };
  assert.equal(pickTemplate([campWide, teen], formReceivedCodes("teen_volunteer"))?.body, "wait to hear from us");
  assert.equal(pickTemplate([campWide, teen], formReceivedCodes("new_family"))?.body, "camp-wide");
  // A blank saved row does not count.
  assert.equal(pickTemplate([campWide, adultBlank], formReceivedCodes("new_adult"))?.body, "camp-wide");
  assert.equal(pickTemplate([teen], formReceivedCodes("new_adult")), null);
  assert.equal(pickTemplate(null, ["form_received"]), null);
});

test("the stored template is read for this camp, and any read error means the default", async () => {
  const calls: unknown[][] = [];
  const db = {
    from: (table: string) => {
      calls.push(["from", table]);
      const q = {
        select: () => q,
        eq: (...a: unknown[]) => (calls.push(["eq", ...a]), q),
        in: async (...a: unknown[]) => (
          calls.push(["in", ...a]),
          { data: [{ code: "form_received", subject: "S", body: "B" }], error: null }
        ),
      };
      return q;
    },
  };
  assert.deepEqual(await loadCampTemplate(db, "camp-1", ["form_received_adult", "form_received"]), { subject: "S", body: "B" });
  assert.deepEqual(calls[1], ["eq", "camp_id", "camp-1"]);

  const failing = { from: () => ({ select: () => ({ eq: () => ({ in: async () => ({ data: null, error: { message: "nope" } }) }) }) }) };
  assert.equal(await loadCampTemplate(failing, "camp-1", ["x"]), null);
  assert.equal(await loadCampTemplate({ from: () => { throw new Error("boom"); } }, "camp-1", ["x"]), null);
});

test("an unknown placeholder cannot be saved on a message that sends unread", () => {
  const balance = templateSpec("balance_reminder")!;
  assert.match(templateProblem(balance, { subject: "Hi", body: "Dear {{guardian_name}}" }) ?? "", /\{\{guardian_name\}\}/);
  assert.equal(templateProblem(balance, BALANCE_REMINDER_STARTER), null);
  assert.equal(templateProblem(balance, { subject: "", body: "x" }), "Add a subject.");
  // The volunteer acceptance is checked when Accept is pressed instead.
  assert.equal(templateProblem(templateSpec("volunteer_accepted_adult")!, { subject: "s", body: "{{requirements_list}}" }), null);
  assert.equal(templateProblem(templateSpec("documents_reminder")!, DOCUMENTS_REMINDER_STARTER), null);
  assert.equal(templateProblem(templateSpec("payment_receipt")!, PAYMENT_RECEIPT_STARTER), null);
  assert.equal(templateProblem(templateSpec("form_received_adult")!, templateSpec("form_received_adult")!.starter!), null);
});

test("with no camp template the reminders keep their built-in wording", () => {
  const base = {
    campName: "Camp Hope",
    householdName: "The Lee family",
    camperNames: ["Sam Lee"],
    balanceCents: 10000,
    nextDueOn: null,
    onlinePayment: true,
    payUrl: "https://camp.example/pay/t",
    checkInstructions: "Checks to Camp Hope.",
    contactEmail: "office@camp.example",
  };
  assert.deepEqual(buildBalanceReminder({ ...base, template: null }), buildBalanceReminder(base));
});

test("the camp's balance reminder wording is used, and the pay link is never dropped", () => {
  const r = buildBalanceReminder({
    campName: "Camp Hope",
    householdName: "The Lee family",
    camperNames: ["Sam Lee", "Mia Lee"],
    balanceCents: 10000,
    nextDueOn: null,
    onlinePayment: true,
    payUrl: "https://camp.example/pay/t",
    checkInstructions: "Checks to Camp Hope.",
    contactEmail: null,
    template: { subject: "{{camp_name}}: {{balance}} due", body: "Hello {{household_name}}, {{camper_names}} owe {{balance}}. {{next_payment_line}}" },
  });
  assert.equal(r.subject, "Camp Hope: $100.00 due");
  assert.match(r.body, /^Hello The Lee family, Sam Lee and Mia Lee owe \$100\.00\.\n\nYou can see your invoice and pay online at https:\/\/camp\.example\/pay\/t\n\nChecks to Camp Hope\.$/);

  const starter = buildBalanceReminder({
    campName: "Camp Hope",
    householdName: "The Lee family",
    camperNames: ["Sam Lee"],
    balanceCents: 10000,
    nextDueOn: "2027-05-01",
    onlinePayment: false,
    payUrl: null,
    checkInstructions: "Checks to Camp Hope.",
    contactEmail: null,
    template: BALANCE_REMINDER_STARTER,
  });
  assert.match(starter.body, /at Camp Hope\. The next payment is due on 2027-05-01\./);
  assert.doesNotMatch(starter.body, /\/pay\//);
  assert.match(starter.body, /write to us at the camp office/);
  assert.doesNotMatch(starter.body, /\{\{/);
});

test("the documents reminder says the forms were due once the date has passed", () => {
  const input = {
    campName: "Camp Hope",
    householdName: "The Lee family",
    campers: [{ name: "Sam Lee", missing: ["Medical form"], uploadUrl: "https://camp.example/docs/a" }],
    formsDueOn: "2027-06-01",
    contactEmail: "office@camp.example",
  };
  assert.match(buildDocumentsReminder(input).body, /Everything is due by 2027-06-01\./);
  assert.match(buildDocumentsReminder({ ...input, overdue: true }).body, /These were due on 2027-06-01\. Please send them as soon as you can\./);

  const own = buildDocumentsReminder({ ...input, overdue: true, template: { subject: "Forms", body: "Hi {{household_name}}.\n\n{{due_line}}" } });
  // The missing list (with the upload link) is added even though the wording left it out.
  assert.match(own.body, /^Hi The Lee family\.\n\nThese were due on 2027-06-01\. Please send them as soon as you can\.\n\nSam Lee:\n  - Medical form\n  Upload Sam Lee's documents here: https:\/\/camp\.example\/docs\/a\n\nUpload links are private/);
  const starter = buildDocumentsReminder({ ...input, template: DOCUMENTS_REMINDER_STARTER });
  assert.doesNotMatch(starter.body, /\{\{/);
  assert.match(starter.body, /write to office@camp\.example\./);
});

test("the camp's payment receipt wording keeps the balance and pay link", () => {
  const r = buildPaymentReceipt({
    campName: "Camp Hope",
    householdName: "The Lee family",
    amountCents: 25000,
    camperNames: [],
    balanceCents: 5000,
    payUrl: "https://camp.example/pay/t",
    template: PAYMENT_RECEIPT_STARTER,
  });
  assert.equal(r.subject, "Camp Hope: payment received, thank you");
  assert.match(r.body, /payment of \$250\.00 for your campers\./);
  assert.match(r.body, /Remaining balance: \$50\.00\n\nYou can pay the rest at https:\/\/camp\.example\/pay\/t/);
});

test("the volunteer starter receipt asks them to wait to hear from us", () => {
  const out = composeFormReceived(templateSpec("form_received_teen")!.starter, {
    campName: "Camp Hope",
    formTitle: "Teen Volunteer",
    detailLines: [],
  });
  assert.match(out.body, /Please wait to hear from us/);
  assert.match(out.body, /teen volunteer at Camp Hope/);
  assert.doesNotMatch(out.body, /\{\{/);
});
