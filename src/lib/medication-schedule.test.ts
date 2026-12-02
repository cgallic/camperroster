import assert from "node:assert/strict";
import test from "node:test";
import {
  MAX_ORDER_DAYS,
  buildDoseSchedule,
  daysInclusive,
  doseLabel,
  normalizeTimes,
  validateMedicationOrder,
  zonedTimeToUtcIso,
} from "./medication-schedule.ts";

const camperId = "0b6f1d1e-2c3a-4b5c-8d9e-0f1a2b3c4d5e";
const base = {
  camperId,
  medicationName: " Methylphenidate ",
  dosage: "10 mg",
  route: "By mouth",
  times: ["8:00", "20:00", "08:00"],
  timezone: "America/New_York",
  startDate: "2027-07-11",
  endDate: "2027-07-13",
  source: "parent_supplied",
  prescriber: "",
  notes: "With food",
};

test("normalizeTimes pads, de-duplicates and sorts; rejects malformed input", () => {
  assert.deepEqual(normalizeTimes(["20:00", "8:00", "08:00", " "]), ["08:00", "20:00"]);
  assert.deepEqual(normalizeTimes("12:30, 7:15"), ["07:15", "12:30"]);
  assert.equal(normalizeTimes(["25:00"]), null);
  assert.equal(normalizeTimes(["8am"]), null);
  assert.equal(normalizeTimes(42), null);
});

test("validateMedicationOrder trims and normalizes a good order", () => {
  const result = validateMedicationOrder(base);
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.value.medicationName, "Methylphenidate");
  assert.deepEqual(result.value.times, ["08:00", "20:00"]);
  assert.equal(result.value.source, "parent_supplied");
  assert.equal(result.value.prescriber, null);
  assert.equal(result.value.timezone, "America/New_York");
});

test("validateMedicationOrder refuses missing or inconsistent fields", () => {
  assert.equal(validateMedicationOrder({ ...base, camperId: "nope" }).ok, false);
  assert.equal(validateMedicationOrder({ ...base, medicationName: "  " }).ok, false);
  assert.equal(validateMedicationOrder({ ...base, dosage: "" }).ok, false);
  assert.equal(validateMedicationOrder({ ...base, times: [] }).ok, false);
  assert.equal(validateMedicationOrder({ ...base, startDate: "2027-02-30" }).ok, false);
  assert.equal(validateMedicationOrder({ ...base, endDate: "2027-07-10" }).ok, false);
  assert.equal(validateMedicationOrder({ ...base, endDate: "2028-07-10" }).ok, false);
});

test("an unknown time zone falls back to UTC rather than failing", () => {
  const result = validateMedicationOrder({ ...base, timezone: "Mars/Olympus" });
  assert.equal(result.ok && result.value.timezone, "UTC");
});

test("zonedTimeToUtcIso honours daylight saving", () => {
  assert.equal(zonedTimeToUtcIso("2027-07-11", "08:00", "America/New_York"), "2027-07-11T12:00:00.000Z");
  assert.equal(zonedTimeToUtcIso("2027-01-11", "08:00", "America/New_York"), "2027-01-11T13:00:00.000Z");
  assert.equal(zonedTimeToUtcIso("2027-07-11", "21:30", "UTC"), "2027-07-11T21:30:00.000Z");
});

test("buildDoseSchedule makes one dose per day per time, oldest first", () => {
  const doses = buildDoseSchedule({ startDate: "2027-07-11", endDate: "2027-07-13", times: ["08:00", "20:00"], timezone: "America/New_York" });
  assert.equal(doses.length, 6);
  assert.equal(doses[0], "2027-07-11T12:00:00.000Z");
  assert.equal(doses[5], "2027-07-14T00:00:00.000Z");
});

test("buildDoseSchedule with `after` keeps only later doses", () => {
  const doses = buildDoseSchedule(
    { startDate: "2027-07-11", endDate: "2027-07-12", times: ["08:00", "20:00"], timezone: "UTC" },
    { after: new Date("2027-07-11T08:00:00Z") },
  );
  assert.deepEqual(doses, ["2027-07-11T20:00:00.000Z", "2027-07-12T08:00:00.000Z", "2027-07-12T20:00:00.000Z"]);
});

test("schedule length is capped and helpers format", () => {
  assert.equal(daysInclusive("2027-07-11", "2027-07-11"), 1);
  const doses = buildDoseSchedule({ startDate: "2027-01-01", endDate: "2028-01-01", times: ["08:00"], timezone: "UTC" });
  assert.equal(doses.length, MAX_ORDER_DAYS);
  assert.equal(doseLabel("10 mg", "By mouth"), "10 mg · By mouth");
  assert.equal(doseLabel("10 mg", null), "10 mg");
});
