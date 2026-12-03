import assert from "node:assert/strict";
import test from "node:test";

import {
  carriedOverLabel,
  carryOverOffers,
  coveringRecords,
  coversDocument,
  describeRequiredWhen,
  isRequiredFor,
  isThisSeason,
  normalizeRequiredWhen,
  recordsByApplication,
} from "./document-carry-over.ts";
import { clearanceCutoff, recordsByApplication as meetingRecordsByApplication } from "./meeting-checkin.ts";

// --- 1. volunteers matched by email --------------------------------------

const apps = [
  { id: "a2027", email: "Pat@Example.org " },
  { id: "a2026", email: "pat@example.org" },
  { id: "other", email: "sam@example.org" },
  { id: "noemail", email: null },
];
const pgc2026 = { document_type_id: "pgc", staff_application_id: "a2026", status: "approved", expires_on: "2031-05-01" };

test("a returning volunteer's records follow them by email, never to someone else", () => {
  const records = [pgc2026, { document_type_id: "pgc", staff_application_id: "noemail", status: "approved", expires_on: null }];
  const map = recordsByApplication(apps, records);
  assert.deepEqual(map.get("a2027"), [pgc2026]);
  assert.deepEqual(map.get("other"), []);
  assert.equal(map.get("noemail")?.length, 1);
  // The meeting check-in uses the same helper.
  assert.equal(meetingRecordsByApplication, recordsByApplication);
});

test("a borrowed clearance counts only while still good on Aug 1 of the camp year", () => {
  const cutoff = clearanceCutoff(2027);
  assert.equal(coversDocument(pgc2026, "a2027", cutoff), true);
  assert.equal(coversDocument({ ...pgc2026, expires_on: "2027-07-15" }, "a2027", cutoff), false);
  assert.equal(coversDocument({ ...pgc2026, expires_on: "2027-08-01" }, "a2027", cutoff), true);
  assert.equal(coversDocument({ ...pgc2026, expires_on: null }, "a2027", cutoff), true);
  assert.equal(coversDocument({ ...pgc2026, status: "submitted" }, "a2027", cutoff), false);
  // The application's own approved record counts as it always has.
  assert.equal(coversDocument({ ...pgc2026, staff_application_id: "a2027", expires_on: "2027-07-15" }, "a2027", cutoff), true);
});

test("the covering record prefers the application's own over a borrowed one", () => {
  const own = { document_type_id: "pgc", staff_application_id: "a2027", status: "approved", expires_on: "2032-01-01" };
  const lapsed = { document_type_id: "bg", staff_application_id: "a2026", status: "approved", expires_on: "2027-06-01" };
  const covering = coveringRecords("a2027", [pgc2026, own, lapsed], clearanceCutoff(2027));
  assert.equal(covering.get("pgc"), own);
  assert.equal(covering.has("bg"), false);
  assert.equal(coveringRecords("a2027", [pgc2026], clearanceCutoff(2027)).get("pgc"), pgc2026);
});

// --- 2. keeping last season's file ---------------------------------------

const card2026 = { id: "r1", document_type_id: "ins", season_id: "s2026", status: "approved", file_path: "c/x.pdf", updated_at: "2026-05-01" };

test("last season's approved file is offered while this season has none", () => {
  assert.equal(carryOverOffers([card2026], "s2027").get("ins"), card2026);
  assert.equal(carryOverOffers([card2026, { ...card2026, id: "r2", season_id: "s2027", status: "missing", file_path: null }], "s2027").size, 0);
  assert.equal(carryOverOffers([{ ...card2026, status: "rejected" }], "s2027").size, 0);
  assert.equal(carryOverOffers([{ ...card2026, file_path: null }], "s2027").size, 0);
  assert.equal(carryOverOffers([card2026], null).size, 0);
  const newer = { ...card2026, id: "r3", season_id: "s2025", updated_at: "2026-06-01" };
  assert.equal(carryOverOffers([card2026, newer], "s2027").get("ins")?.id, "r3");
});

test("a record with no season counts as this season's", () => {
  assert.equal(isThisSeason({ season_id: null }, "s2027"), true);
  assert.equal(isThisSeason({ season_id: "s2026" }, "s2027"), false);
  assert.equal(isThisSeason({ season_id: "s2026" }, null), true);
  assert.equal(carriedOverLabel(2026), "Carried over from 2026");
  assert.equal(carriedOverLabel(null), "Carried over from last year");
});

// --- 3. required only when an answer matches -----------------------------

const physical = { is_required: true, required_when: { field_key: "on_rx_meds", op: "eq", value: "Yes" } };

test("a conditional document is owed only when the answer matches", () => {
  assert.equal(isRequiredFor(physical, { on_rx_meds: "Yes" }), true);
  assert.equal(isRequiredFor(physical, { on_rx_meds: "yes" }), true);
  assert.equal(isRequiredFor(physical, { on_rx_meds: "No" }), false);
  // A checkbox stores true/false.
  assert.equal(isRequiredFor(physical, { on_rx_meds: true }), true);
  assert.equal(isRequiredFor(physical, { on_rx_meds: false }), false);
});

test("no answer, or no form on file, never waives a document", () => {
  assert.equal(isRequiredFor(physical, null), true);
  assert.equal(isRequiredFor(physical, {}), true);
  assert.equal(isRequiredFor(physical, { on_rx_meds: "  " }), true);
});

test("without a condition the old rule holds, and optional stays optional", () => {
  assert.equal(isRequiredFor({ is_required: true }, { anything: "x" }), true);
  assert.equal(isRequiredFor({ is_required: true, required_when: null }, null), true);
  assert.equal(isRequiredFor({ is_required: false, required_when: physical.required_when }, { on_rx_meds: "Yes" }), false);
});

test("choice and free-text conditions use the flag matcher", () => {
  const choice = { is_required: true, required_when: { field_key: "meds", op: "in", values: ["Prescription", "Both"] } };
  assert.equal(isRequiredFor(choice, { meds: "Both" }), true);
  assert.equal(isRequiredFor(choice, { meds: ["Over the counter", "Prescription"] }), true);
  assert.equal(isRequiredFor(choice, { meds: "None" }), false);
  const text = { is_required: true, required_when: { field_key: "rx_list", op: "any" } };
  assert.equal(isRequiredFor(text, { rx_list: "Ritalin 10mg" }), true);
  assert.equal(isRequiredFor(text, { rx_list: "N/A" }), false);
});

test("required_when is read defensively", () => {
  assert.equal(normalizeRequiredWhen(null), null);
  assert.equal(normalizeRequiredWhen({ op: "eq", value: "Yes" }), null);
  assert.equal(normalizeRequiredWhen({ field_key: "x", op: "bogus" }), null);
  assert.equal(normalizeRequiredWhen([1]), null);
  assert.deepEqual(normalizeRequiredWhen({ field_key: " meds ", op: "eq", value: "Yes" }), { field_key: "meds", op: "eq", value: "Yes" });
  assert.equal(isRequiredFor({ is_required: true, required_when: { garbage: true } }, { meds: "No" }), true);
});

test("the settings line says who owes it", () => {
  assert.equal(describeRequiredWhen(null), "Required for every camper");
  assert.equal(
    describeRequiredWhen({ field_key: "on_rx_meds", op: "eq", value: "Yes" }, "Prescription medication"),
    'Only when "Prescription medication" is Yes',
  );
  assert.equal(describeRequiredWhen({ field_key: "meds", op: "in", values: ["A", "B"] }), 'Only when "meds" is A or B');
});
