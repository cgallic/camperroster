import assert from "node:assert/strict";
import test from "node:test";

import { bumpYearInText, pickFormToCopy, shiftDate, shiftTimestamp } from "./season-copy.ts";

test("only the source year moves in names and titles", () => {
  assert.equal(bumpYearInText("Camp Hope 2027 - New Families", 2027, 2028), "Camp Hope 2028 - New Families");
  assert.equal(bumpYearInText("Summer 2027 • July 11–17 (Session 1)", 2027, 2028), "Summer 2028 • July 11–17 (Session 1)");
  assert.equal(bumpYearInText("Class of 2030, est. 1998", 2027, 2028), "Class of 2030, est. 1998");
  assert.equal(bumpYearInText("Room 20271", 2027, 2028), "Room 20271");
});

test("dates move one calendar year; Feb 29 lands on Feb 28", () => {
  assert.equal(shiftDate("2027-07-11", 1), "2028-07-11");
  assert.equal(shiftDate("2028-02-29", 1), "2029-02-28");
  assert.equal(shiftTimestamp("2027-02-15T05:00:00.000Z", 1), "2028-02-15T05:00:00.000Z");
  assert.equal(shiftTimestamp("2027-07-01T00:00:00+00:00", 1), "2028-07-01T00:00:00.000Z");
  assert.equal(shiftTimestamp(null, 1), null);
});

test("the live form is carried forward, else the newest draft", () => {
  assert.equal(
    pickFormToCopy([
      { version: 1, published_at: null },
      { version: 2, published_at: "2026-12-01" },
      { version: 3, published_at: null },
    ])?.version,
    2,
  );
  assert.equal(pickFormToCopy([{ version: 1, published_at: null }, { version: 2, published_at: null }])?.version, 2);
  assert.equal(pickFormToCopy([]), null);
});
