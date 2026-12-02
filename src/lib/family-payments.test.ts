import { test } from "node:test";
import assert from "node:assert/strict";
import {
  buildBalanceReminder,
  buildDocumentsReminder,
  buildPaymentReceipt,
  camperDisplayName,
  checkPaymentText,
  checkoutReturnUrls,
  isPayToken,
  joinNames,
  selectReminderRecipients,
} from "./family-payments.ts";

const TOKEN = "a".repeat(32) + "0123456789abcdef0123456789abcdef";

test("pay tokens are exactly 64 lowercase hex characters", () => {
  assert.equal(isPayToken(TOKEN), true);
  assert.equal(isPayToken(TOKEN.toUpperCase()), false);
  assert.equal(isPayToken(TOKEN.slice(1)), false);
  assert.equal(isPayToken("../" + TOKEN.slice(3)), false);
  assert.equal(isPayToken(null), false);
});

test("Stripe returns a form family to its pay page, a portal parent to the portal", () => {
  const pay = checkoutReturnUrls("https://camp.example/", { payToken: TOKEN, viaPortal: false });
  assert.equal(pay.successUrl, `https://camp.example/pay/${TOKEN}?paid=1&session_id={CHECKOUT_SESSION_ID}`);
  assert.equal(pay.cancelUrl, `https://camp.example/pay/${TOKEN}?paid=0`);

  const portal = checkoutReturnUrls("https://camp.example", { payToken: TOKEN, viaPortal: true });
  assert.equal(portal.successUrl, "https://camp.example/portal?paid=1&session_id={CHECKOUT_SESSION_ID}");
  assert.equal(portal.cancelUrl, "https://camp.example/portal?paid=0");

  // Before the migration there is no token; the old behaviour stands.
  assert.match(checkoutReturnUrls("https://camp.example", { payToken: null, viaPortal: false }).successUrl, /\/portal\?paid=1/);
});

test("names join the way people write them", () => {
  assert.equal(joinNames([]), "");
  assert.equal(joinNames(["Ann"]), "Ann");
  assert.equal(joinNames(["Ann", "Ben"]), "Ann and Ben");
  assert.equal(joinNames(["Ann", " ", "Ben", "Cy"]), "Ann, Ben and Cy");
  assert.equal(camperDisplayName({ preferred_name: "Sam", legal_first_name: "Samuel", legal_last_name: "Lee" }), "Sam Lee");
  assert.equal(camperDisplayName({ preferred_name: "", legal_first_name: "Ana", legal_last_name: "Ruiz" }), "Ana Ruiz");
});

test("the receipt names the amount, the campers, the balance and the camp", () => {
  const r = buildPaymentReceipt({
    campName: "Camp Hope",
    householdName: "The Lee family",
    amountCents: 25000,
    camperNames: ["Sam Lee", "Mia Lee"],
    balanceCents: 15050,
    payUrl: `https://camp.example/pay/${TOKEN}`,
  });
  assert.equal(r.subject, "Camp Hope: payment received, thank you");
  assert.match(r.body, /^Dear The Lee family,/);
  assert.match(r.body, /Camp Hope received your payment of \$250\.00 for Sam Lee and Mia Lee\./);
  assert.match(r.body, /Remaining balance: \$150\.50/);
  assert.match(r.body, new RegExp(`pay the rest at https://camp.example/pay/${TOKEN}`));
});

test("a receipt that clears the invoice says so and offers no pay link", () => {
  const r = buildPaymentReceipt({
    campName: "Camp Hope",
    householdName: "The Lee family",
    amountCents: 40050,
    camperNames: [],
    balanceCents: -5,
    payUrl: `https://camp.example/pay/${TOKEN}`,
  });
  assert.match(r.body, /payment of \$400\.50\./);
  assert.match(r.body, /paid in full/);
  assert.doesNotMatch(r.body, /\/pay\//);
});

test("check instructions come from the camp, or a fallback that invents no address", () => {
  assert.equal(checkPaymentText("Camp Hope", "  Mail checks to PO Box 1.  "), "Mail checks to PO Box 1.");
  const fallback = checkPaymentText("Camp Hope", null);
  assert.match(fallback, /make it out to "Camp Hope"/);
  assert.doesNotMatch(fallback, /\d{5}/);
});

test("the balance reminder links the pay page only when online payment is on", () => {
  const base = {
    campName: "Camp Hope",
    householdName: "The Lee family",
    camperNames: ["Sam Lee"],
    balanceCents: 10000,
    nextDueOn: "2027-05-01",
    payUrl: `https://camp.example/pay/${TOKEN}`,
    checkInstructions: "Checks to Camp Hope.",
    contactEmail: "office@camp.example",
  };
  const on = buildBalanceReminder({ ...base, onlinePayment: true });
  assert.match(on.body, /\$100\.00 is still due for Sam Lee at Camp Hope\. The next payment is due on 2027-05-01\./);
  assert.match(on.body, /pay online at https:\/\/camp\.example\/pay\//);
  assert.match(on.body, /Checks to Camp Hope\./);

  const off = buildBalanceReminder({ ...base, onlinePayment: false });
  assert.doesNotMatch(off.body, /\/pay\//);
  assert.match(off.body, /Checks to Camp Hope\./);
});

test("the documents reminder lists each camper's missing items", () => {
  const r = buildDocumentsReminder({
    campName: "Camp Hope",
    householdName: "The Lee family",
    campers: [
      { name: "Sam Lee", missing: ["Medical form", "Insurance card"] },
      { name: "Mia Lee", missing: ["Medical form"] },
    ],
    formsDueOn: "2027-06-01",
    contactEmail: null,
  });
  assert.match(r.body, /Sam Lee:\n  - Medical form\n  - Insurance card/);
  assert.match(r.body, /Mia Lee:\n  - Medical form/);
  assert.match(r.body, /due by 2027-06-01/);
  assert.doesNotMatch(r.body, /Upload/);
});

test("the documents reminder carries each camper's upload link when it has one", () => {
  const r = buildDocumentsReminder({
    campName: "Camp Hope",
    householdName: "The Lee family",
    campers: [
      { name: "Sam Lee", missing: ["Medical form"], uploadUrl: "https://camp.example/docs/abc" },
      { name: "Mia Lee", missing: ["Medical form"], uploadUrl: null },
    ],
    formsDueOn: null,
    contactEmail: "office@camp.example",
  });
  assert.match(r.body, /Sam Lee:\n  - Medical form\n  Upload Sam Lee's documents here: https:\/\/camp\.example\/docs\/abc/);
  assert.doesNotMatch(r.body, /Upload Mia Lee/);
  assert.match(r.body, /private to your family/);
});

test("reminder recipients: only eligible households, one message each, addresses cleaned", () => {
  const selection = selectReminderRecipients([
    {
      familyId: "f1",
      householdName: "Lee",
      eligible: true,
      data: 1,
      guardians: [
        { email: "Pat@Example.com", first_name: "Pat", last_name: "Lee" },
        { email: " pat@example.com ", first_name: "Pat", last_name: "Lee" },
        { email: "not-an-email", first_name: "X" },
        { email: "jo@example.com", first_name: "Jo", last_name: null },
      ],
    },
    { familyId: "f2", householdName: "Paid up", eligible: false, data: 2, guardians: [{ email: "paid@example.com" }] },
    { familyId: "f3", householdName: "No email", eligible: true, data: 3, guardians: [{ email: null }, { email: "" }] },
    // The same household twice (two invoices) is still one message.
    { familyId: "f1", householdName: "Lee", eligible: true, data: 4, guardians: [{ email: "other@example.com" }] },
  ]);

  assert.equal(selection.families.length, 1);
  const lee = selection.families[0];
  assert.equal(lee.familyId, "f1");
  assert.equal(lee.data, 1);
  assert.deepEqual(
    lee.recipients.map((r) => [r.email, r.name]),
    [
      ["Pat@Example.com", "Pat Lee"],
      ["jo@example.com", "Jo"],
    ],
  );
  assert.deepEqual(selection.unreachable, [{ familyId: "f3", householdName: "No email" }]);
});
