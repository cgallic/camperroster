import { test } from "node:test";
import assert from "node:assert/strict";
import {
  addDays,
  describeSchedule,
  duePoints,
  isScheduleOn,
  normalizeReminderDays,
  normalizeSchedule,
  reminderPoints,
} from "./document-reminder-schedule.ts";

const DUE = "2027-06-01";
const BOTH = { daysBefore: 7, daysAfter: 3 };

test("reminder days are whole numbers from 1 to 60; anything else is off", () => {
  assert.equal(normalizeReminderDays(7), 7);
  assert.equal(normalizeReminderDays(" 3 "), 3);
  for (const off of [null, undefined, "", 0, -1, 61, 2.5, "seven", NaN]) assert.equal(normalizeReminderDays(off), null, String(off));
  assert.deepEqual(normalizeSchedule(null), { daysBefore: null, daysAfter: null });
  assert.equal(isScheduleOn(normalizeSchedule({})), false);
  assert.equal(isScheduleOn(normalizeSchedule({ daysAfter: 3 })), true);
});

test("dates move by calendar day across months and years", () => {
  assert.equal(addDays("2027-06-01", -7), "2027-05-25");
  assert.equal(addDays("2027-02-27", 3), "2027-03-02");
  assert.equal(addDays("2026-12-30", 3), "2027-01-02");
});

test("each reminder point names its due date, so a moved date sends again", () => {
  assert.deepEqual(reminderPoints(DUE, BOTH), [
    { kind: "before", days: 7, sendOn: "2027-05-25", key: "before:7:2027-06-01" },
    { kind: "after", days: 3, sendOn: "2027-06-04", key: "after:3:2027-06-01" },
  ]);
  assert.notEqual(reminderPoints("2027-06-08", BOTH)[0].key, reminderPoints(DUE, BOTH)[0].key);
  assert.deepEqual(reminderPoints(null, BOTH), []);
  assert.deepEqual(reminderPoints("June 1", BOTH), []);
  assert.deepEqual(reminderPoints(DUE, { daysBefore: null, daysAfter: null }), []);
});

test("nothing is due while the schedule is off (the default)", () => {
  for (const today of ["2027-05-25", "2027-06-01", "2027-06-04"]) {
    assert.deepEqual(duePoints(today, DUE, { daysBefore: null, daysAfter: null }), []);
  }
});

test("the before reminder goes out from its day until the due date", () => {
  const kinds = (today: string) => duePoints(today, DUE, BOTH).map((p) => p.kind);
  assert.deepEqual(kinds("2027-05-24"), []);
  assert.deepEqual(kinds("2027-05-25"), ["before"]);
  // A missed run catches up the next day; the send record stops a repeat.
  assert.deepEqual(kinds("2027-05-31"), ["before"]);
  assert.deepEqual(kinds("2027-06-01"), []);
});

test("the after reminder goes out from its day for one week", () => {
  const kinds = (today: string) => duePoints(today, DUE, BOTH).map((p) => p.kind);
  assert.deepEqual(kinds("2027-06-03"), []);
  assert.deepEqual(kinds("2027-06-04"), ["after"]);
  assert.deepEqual(kinds("2027-06-10"), ["after"]);
  assert.deepEqual(kinds("2027-06-11"), []);
  // Turning it on long after the date does not mail families about an old deadline.
  assert.deepEqual(kinds("2027-09-01"), []);
});

test("bad dates never schedule anything", () => {
  assert.deepEqual(duePoints("not a date", DUE, BOTH), []);
  assert.deepEqual(duePoints("2027-05-30", null, BOTH), []);
});

test("the messages map spells out the timing", () => {
  assert.equal(
    describeSchedule(BOTH, DUE),
    "7 days before the forms due date (2027-06-01), and 3 days after, to households still missing required paperwork. Goes out on 2027-05-25 and 2027-06-04.",
  );
  assert.equal(
    describeSchedule({ daysBefore: null, daysAfter: 1 }, DUE),
    "1 day after the forms due date (2027-06-01), to households still missing required paperwork. Goes out on 2027-06-02.",
  );
  assert.match(describeSchedule(BOTH, null), /no forms due date yet/);
  assert.equal(describeSchedule({ daysBefore: null, daysAfter: null }, DUE), "Off. Nothing goes out on a schedule.");
});
