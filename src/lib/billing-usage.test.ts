import { test } from "node:test";
import assert from "node:assert/strict";
import { billableCampers, campYear, campYearStart, usageEventId, usageToReport } from "./billing-usage.ts";

test("fall registrations count toward next summer", () => {
  assert.equal(campYear(new Date("2026-10-15T00:00:00Z")), 2027);
  assert.equal(campYear(new Date("2027-07-01T00:00:00Z")), 2027);
  assert.equal(campYear(new Date("2027-08-31T23:59:59Z")), 2027);
  assert.equal(campYear(new Date("2027-09-01T00:00:00Z")), 2028);
  assert.equal(campYearStart(2027).toISOString(), "2026-09-01T00:00:00.000Z");
});

test("first 25 campers each camp year are free", () => {
  assert.equal(billableCampers(0), 0);
  assert.equal(billableCampers(25), 0);
  assert.equal(billableCampers(26), 1);
  assert.equal(billableCampers(330), 305);
});

test("only new billable campers are reported, never a negative", () => {
  assert.equal(usageToReport(10, 0), 10);
  assert.equal(usageToReport(10, 7), 3);
  assert.equal(usageToReport(7, 10), 0);
  assert.equal(usageEventId("abc", 2027, 12), "cr-usage-abc-2027-12");
});
