import { test } from "node:test";
import assert from "node:assert/strict";
import { buildConfirmationMessages, composeFormReceived, documentUploadLinkLines, greet, submitterEmail, waitlistLines } from "./form-confirmation.ts";

const fields = [
  { field_key: "second_parent_guardian_email", field_type: "email" as const, display_order: 20 },
  { field_key: "guardian_email", field_type: "email" as const, display_order: 5 },
  { field_key: "guardian_name", field_type: "text" as const, display_order: 1 },
];

test("the receipt goes to the first email the form asks for", () => {
  const answers = { guardian_email: " parent@example.com ", second_parent_guardian_email: "other@example.com" };
  assert.equal(submitterEmail({ fields, answers }), "parent@example.com");
});

test("a submission queues a receipt for the family and an alert for the director", () => {
  const messages = buildConfirmationMessages({
    campName: "Camp Hope",
    directorEmail: "director@example.com",
    formTitle: "New Families",
    fields,
    answers: { guardian_email: "parent@example.com" },
  });
  assert.equal(messages.length, 2);
  assert.deepEqual(messages[0].recipients.map((r) => r.email), ["parent@example.com"]);
  assert.match(messages[0].body, /Camp Hope received your "New Families" form/);
  assert.deepEqual(messages[1].recipients.map((r) => r.email), ["director@example.com"]);
  assert.match(messages[1].body, /parent@example.com/);
});

test("no valid email and no director address means nothing is queued", () => {
  const messages = buildConfirmationMessages({
    campName: "Camp Hope",
    directorEmail: null,
    formTitle: "New Families",
    fields,
    answers: { guardian_email: "not-an-email" },
  });
  assert.deepEqual(messages, []);
});

test("the director alert copies the CC list openly, without repeats or bad addresses", () => {
  const messages = buildConfirmationMessages({
    campName: "Camp Hope",
    directorEmail: "director@example.com",
    directorCcEmails: ["dave@example.org", "DIRECTOR@example.com", "nope", "dave@example.org"],
    formTitle: "New Families",
    fields,
    answers: { guardian_email: "parent@example.com" },
  });
  const alert = messages[1];
  assert.deepEqual(
    alert.recipients.map((r) => [r.email, Boolean(r.cc)]),
    [
      ["director@example.com", false],
      ["dave@example.org", true],
    ],
  );
  // The family's own receipt is never copied to anyone.
  assert.equal(messages[0].recipients.some((r) => r.cc), false);
});

test("the family's confirmation carries the pay link when online payment is on", () => {
  const [receipt] = buildConfirmationMessages({
    campName: "Camp Hope",
    directorEmail: null,
    formTitle: "New Families",
    fields,
    answers: { guardian_email: "parent@example.com" },
    payment: {
      balanceCents: 45000,
      onlinePayment: true,
      payUrl: "https://camp.example/pay/abc",
      checkInstructions: "Checks to Camp Hope.",
    },
  });
  assert.match(receipt.body, /Tuition due: \$450\.00\./);
  assert.match(receipt.body, /pay online at https:\/\/camp\.example\/pay\/abc/);
  assert.match(receipt.body, /Checks to Camp Hope\./);
});

test("with online payment off the confirmation explains the check instead", () => {
  const [receipt] = buildConfirmationMessages({
    campName: "Camp Hope",
    directorEmail: null,
    formTitle: "New Families",
    fields,
    answers: { guardian_email: "parent@example.com" },
    payment: {
      balanceCents: 45000,
      onlinePayment: false,
      payUrl: "https://camp.example/pay/abc",
      checkInstructions: "Checks to Camp Hope.",
    },
  });
  assert.doesNotMatch(receipt.body, /\/pay\//);
  assert.match(receipt.body, /Checks to Camp Hope\./);

  const [nothingOwed] = buildConfirmationMessages({
    campName: "Camp Hope",
    directorEmail: null,
    formTitle: "New Families",
    fields,
    answers: { guardian_email: "parent@example.com" },
    payment: { balanceCents: 0, onlinePayment: true, payUrl: "https://camp.example/pay/abc", checkInstructions: "x" },
  });
  assert.doesNotMatch(nothingOwed.body, /Tuition due/);
});

test("the family receipt carries each camper's private upload link; the director alert does not", () => {
  const links = [
    { camperName: "Ava", url: "https://example.test/docs/aaa" },
    { camperName: "Ben", url: "https://example.test/docs/bbb" },
  ];
  const messages = buildConfirmationMessages({
    campName: "Camp Hope",
    directorEmail: "director@example.com",
    formTitle: "New Families",
    fields,
    answers: { guardian_email: "parent@example.com" },
    uploadLinks: links,
  });
  assert.match(messages[0].body, /Ava: https:\/\/example\.test\/docs\/aaa/);
  assert.match(messages[0].body, /Ben: https:\/\/example\.test\/docs\/bbb/);
  assert.doesNotMatch(messages[1].body, /docs\//);
});

test("documentUploadLinkLines is empty without links and names a single camper", () => {
  assert.deepEqual(documentUploadLinkLines(undefined), []);
  assert.deepEqual(documentUploadLinkLines([]), []);
  const lines = documentUploadLinkLines([{ camperName: "Ava", url: "https://example.test/docs/aaa" }]).join("\n");
  assert.match(lines, /Upload Ava's camp documents/);
  assert.match(lines, /https:\/\/example\.test\/docs\/aaa/);
});

test("the family email carries the tuition, the pay link and the upload links together", () => {
  const [receipt] = buildConfirmationMessages({
    campName: "Camp Hope",
    directorEmail: null,
    formTitle: "New Families",
    fields,
    answers: { guardian_email: "parent@example.com" },
    payment: {
      balanceCents: 45000,
      onlinePayment: true,
      payUrl: "https://camp.example/pay/abc",
      checkInstructions: "Checks to Camp Hope.",
    },
    uploadLinks: [{ camperName: "Ava", url: "https://example.test/docs/aaa" }],
  });
  assert.match(receipt.body, /Tuition due: \$450\.00\./);
  assert.match(receipt.body, /pay online at https:\/\/camp\.example\/pay\/abc/);
  assert.match(receipt.body, /Upload Ava's camp documents/);
  assert.match(receipt.body, /https:\/\/example\.test\/docs\/aaa/);
});

test("the default form_received template reads exactly as the old hard-coded receipt", () => {
  const legacy = (details: string[]) =>
    [
      "Hello,",
      "",
      'Thank you. Camp Hope received your "New Families" form.',
      "",
      "A member of the camp team will review it and contact you about next steps. You don't need to submit it again.",
      ...details,
      "",
      "— Camp Hope",
    ].join("\n");
  const base = { campName: "Camp Hope", directorEmail: null, formTitle: "New Families", fields, answers: { guardian_email: "parent@example.com" } };

  const [plain] = buildConfirmationMessages(base);
  assert.equal(plain.subject, "Camp Hope: we received your form");
  assert.equal(plain.body, legacy([]));

  const uploadLinks = [{ camperName: "Sam", url: "https://camp.example/u/1" }];
  const payment = { balanceCents: 45000, onlinePayment: false, payUrl: null, checkInstructions: "Checks to Camp Hope." };
  const [full] = buildConfirmationMessages({ ...base, uploadLinks, payment });
  assert.equal(
    full.body,
    legacy(["", "Tuition due: $450.00.", "Checks to Camp Hope.", ...documentUploadLinkLines(uploadLinks)]),
  );
});

test("a camp's own form_received wording is used, and the pay and upload lines are kept", () => {
  const base = { campName: "Camp Hope", directorEmail: null, formTitle: "New Families", fields, answers: { guardian_email: "parent@example.com" } };
  const [edited] = buildConfirmationMessages({
    ...base,
    receiptTemplate: { subject: "Thanks from {{camp_name}}", body: "Please wait to hear from us.\n\n{{form_details}}\n\nCamp Hope" },
    uploadLinks: [{ camperName: "Sam", url: "https://camp.example/u/1" }],
  });
  assert.equal(edited.subject, "Thanks from Camp Hope");
  assert.match(edited.body, /^Please wait to hear from us\.\n\nUpload Sam's camp documents/);
  assert.match(edited.body, /\n\nCamp Hope$/);

  const withoutSlot = composeFormReceived({ subject: "s", body: "Thanks." }, { campName: "C", formTitle: "F", detailLines: ["", "Tuition due: $1.00."] });
  assert.equal(withoutSlot.body, "Thanks.\n\nTuition due: $1.00.");
  const noDetails = composeFormReceived({ subject: "s", body: "Thanks.\n\n{{form_details}}" }, { campName: "C", formTitle: "F", detailLines: [] });
  assert.equal(noDetails.body, "Thanks.");
});

test("switched-off messages are not queued", () => {
  const base = { campName: "Camp Hope", directorEmail: "director@example.com", formTitle: "New Families", fields, answers: { guardian_email: "parent@example.com" } };
  assert.deepEqual(buildConfirmationMessages({ ...base, sendReceipt: false }).map((m) => m.audience_label), ["New form submission"]);
  assert.deepEqual(buildConfirmationMessages({ ...base, sendDirectorAlert: false }).map((m) => m.audience_label), ["Form confirmation"]);
});

test("the greeting uses the guardian's first name when known", () => {
  assert.equal(greet("Hello,\n\nThanks.", "Dana"), "Hello Dana,\n\nThanks.");
  assert.equal(greet("Hello,\n\nThanks.", null), "Hello,\n\nThanks.");
  assert.equal(greet("Dear friends of camp,\n\nThanks.", "Dana"), "Dear friends of camp,\n\nThanks.");
});

test("a fully waitlisted family is told no tuition is due yet, and gets no pay lines", () => {
  const [receipt] = buildConfirmationMessages({
    campName: "Camp Hope",
    directorEmail: null,
    formTitle: "New Families",
    fields,
    answers: { guardian_email: "parent@example.com" },
    payment: { balanceCents: 59500, onlinePayment: true, payUrl: "https://example.test/pay/x", checkInstructions: "Checks to Camp Hope." },
    greetingName: "Dana",
    waitlistedCampers: ["Ava"],
    everyoneWaitlisted: true,
  });
  assert.match(receipt.body, /^Hello Dana,/);
  assert.match(receipt.body, /Ava is on the waitlist\./);
  assert.match(receipt.body, /You don't need to pay anything yet/);
  assert.doesNotMatch(receipt.body, /Tuition due/);
  assert.doesNotMatch(receipt.body, /example\.test\/pay/);
});

test("a family with one camper waitlisted sees tuition for placed campers only, with a note", () => {
  const lines = waitlistLines(["Ava", "Ben"], false);
  assert.match(lines.join("\n"), /Ava and Ben are on the waitlist/);
  assert.match(lines.join("\n"), /added to your bill if a spot opens/);
  assert.deepEqual(waitlistLines([], false), []);
});
