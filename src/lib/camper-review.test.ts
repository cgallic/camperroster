import assert from "node:assert/strict";
import test from "node:test";

import {
  familyEmailDraftHref,
  heldRegistrationIds,
  readReviewStatus,
  registrationsToPlace,
  reviewDecisionError,
  reviewDecisionPatch,
  UNDER_REVIEW_RECEIPT_LINE,
} from "./camper-review.ts";
import { attachRegistrations, type RaisedFlag } from "./form-flags.ts";
import { buildConfirmationMessages } from "./form-confirmation.ts";
import { buildActionItems } from "./setup-status.ts";

const meds: RaisedFlag = { field_key: "meds__2", label: "Prescription medication", answer: "Yes", camper_index: 2, camper_name: "Sam" };
const household: RaisedFlag = { field_key: "aide", label: "Aide in school", answer: "Yes" };

test("only the camper a flag is tied to is held; the others are placed as today", () => {
  const flags = attachRegistrations([meds], ["r1", "r2", "r3"]);
  const held = heldRegistrationIds(flags, true);
  assert.deepEqual(held, ["r2"]);
  assert.deepEqual(registrationsToPlace(["r1", "r2", "r3"], held), ["r1", "r3"]);
});

test("a household question holds the first camper, where Current Intake shows it", () => {
  assert.deepEqual(heldRegistrationIds(attachRegistrations([household, meds, meds], ["r1", "r2"]), true), ["r1", "r2"]);
});

test("no flags, or holding switched off, holds no one", () => {
  assert.deepEqual(heldRegistrationIds([], true), []);
  assert.deepEqual(heldRegistrationIds(attachRegistrations([meds], ["r1", "r2"]), false), []);
  assert.deepEqual(heldRegistrationIds([meds], true), [], "a flag with no registration holds nothing");
  assert.deepEqual(registrationsToPlace(["r1", "r2"], []), ["r1", "r2"]);
});

test("only a camper still waiting can be decided", () => {
  assert.equal(reviewDecisionError("needs_review"), null);
  assert.match(reviewDecisionError(null)!, /not waiting/);
  assert.match(reviewDecisionError("accepted")!, /Already accepted/);
  assert.match(reviewDecisionError("not_accepted")!, /not accepted/);
  assert.equal(readReviewStatus("needs_review"), "needs_review");
  assert.equal(readReviewStatus("maybe"), null);
  assert.equal(readReviewStatus(undefined), null);
});

test("not accepted also marks the registration not accepted; accept leaves its status alone", () => {
  const now = "2026-12-03T12:00:00.000Z";
  assert.deepEqual(reviewDecisionPatch("accepted", "u1", now), { review_status: "accepted", review_decided_by: "u1", review_decided_at: now });
  assert.deepEqual(reviewDecisionPatch("not_accepted", null, now), {
    review_status: "not_accepted",
    review_decided_by: null,
    review_decided_at: now,
    status: "not_accepted",
  });
});

test("the draft email link only opens the director's own mail app", () => {
  assert.equal(familyEmailDraftHref("pat@example.com", "Sam Lee"), "mailto:pat@example.com?subject=Sam%20Lee's%20camp%20registration");
  assert.equal(familyEmailDraftHref("", "Sam"), null);
  assert.equal(familyEmailDraftHref("a@b.com?bcc=x@y.com", "Sam"), null);
});

const receiptInput = {
  campName: "Camp Hope",
  directorEmail: "office@example.org",
  formTitle: "Camper registration",
  fields: [{ field_key: "guardian_email", field_type: "email" as const, display_order: 1 }],
  answers: { guardian_email: "pat@example.com" },
};

test("a held camper's receipt says leadership will follow up; others read as before", () => {
  const [held, alert] = buildConfirmationMessages({ ...receiptInput, underReview: true });
  assert.ok(held.body.includes(UNDER_REVIEW_RECEIPT_LINE));
  assert.match(alert.body, /waiting for Accept in Current Intake/);
  const [plain, plainAlert] = buildConfirmationMessages(receiptInput);
  assert.ok(!plain.body.includes(UNDER_REVIEW_RECEIPT_LINE));
  assert.ok(!plainAlert.body.includes("Accept"));
});

test("Director Home counts held campers first", () => {
  const items = buildActionItems({ held: 2, flagged: 1 });
  assert.deepEqual(items.map((i) => [i.key, i.count, i.label, i.href])[0], ["held", 2, "campers held for review", "/admin/intake?flagged=1"]);
  assert.equal(buildActionItems({ held: 1 })[0].label, "camper held for review");
});
