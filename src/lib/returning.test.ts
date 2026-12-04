import assert from "node:assert/strict";
import test from "node:test";

import {
  camperIdentityKey,
  countCampersInSeason,
  emailKey,
  pickSeasons,
  registrationInSeason,
  toCsv,
  volunteerKindFor,
} from "./returning.ts";

const seasons = [
  { id: "s2025", year: 2025, name: "Summer 2025", is_active: false },
  { id: "s2026", year: 2026, name: "Summer 2026", is_active: false },
  { id: "s2027", year: 2027, name: "Summer 2027", is_active: true },
];

test("the past season is the newest one before the active season that has history", () => {
  const { active, past } = pickSeasons(seasons, ["s2025", "s2026"]);
  assert.equal(active?.id, "s2027");
  assert.equal(past?.id, "s2026");
  assert.equal(pickSeasons(seasons, ["s2025"]).past?.id, "s2025");
  assert.equal(pickSeasons(seasons, ["s2027"]).past, null);
});

test("with no active season the newest season with history is shown", () => {
  const { active, past } = pickSeasons(seasons.map((s) => ({ ...s, is_active: false })), ["s2026"]);
  assert.equal(active, null);
  assert.equal(past?.id, "s2026");
});

test("a registration counts for the active season when its session starts that year", () => {
  assert.equal(registrationInSeason("2027-06-14", 2027), true);
  assert.equal(registrationInSeason("2026-06-15", 2027), false);
  assert.equal(registrationInSeason(null, 2027), true);
  assert.equal(registrationInSeason("2026-06-15", null), true);
});

test("a household is priced only on the children registered this season", () => {
  const household = [
    { id: "returning", registrations: [{ camp_sessions: { start_date: "2026-06-15" } }, { camp_sessions: { start_date: "2027-06-14" } }] },
    { id: "aged-out", registrations: [{ camp_sessions: { start_date: "2026-06-15" } }] },
    { id: "imported-only", registrations: [] },
    { id: "new-sibling", registrations: [{ camp_sessions: [{ start_date: "2027-06-14" }] }] },
  ];
  assert.equal(countCampersInSeason(household, 2027), 2);
  assert.equal(countCampersInSeason(household, 2026), 2);
  assert.equal(countCampersInSeason([{ id: "x", registrations: null }], 2027), 0);
});

test("a waitlisted or not accepted camper is not billed", () => {
  const household = [
    { id: "placed", registrations: [{ id: "r1", status: "submitted", camp_sessions: { start_date: "2027-06-14" } }] },
    { id: "waiting", registrations: [{ id: "r2", status: "submitted", camp_sessions: { start_date: "2027-06-14" } }] },
    { id: "declined", registrations: [{ id: "r3", status: "not_accepted", camp_sessions: { start_date: "2027-06-14" } }] },
  ];
  assert.equal(countCampersInSeason(household, 2027), 2);
  assert.equal(countCampersInSeason(household, 2027, new Set(["r2"])), 1);
  assert.equal(countCampersInSeason(household.slice(1, 2), 2027, new Set(["r2"])), 0);
});

test("camper identity ignores case and whitespace but needs all three parts", () => {
  assert.equal(camperIdentityKey(" Ava ", "SMITH", "2015-03-02"), camperIdentityKey("ava", "smith", "2015-03-02T00:00:00"));
  assert.equal(camperIdentityKey("Ava", "Smith", null), null);
  assert.equal(emailKey(" Pat@Example.COM "), "pat@example.com");
  assert.equal(emailKey(""), null);
});

test("teen and adult volunteers come from the participant type", () => {
  assert.equal(volunteerKindFor("teen_volunteer"), "teen");
  assert.equal(volunteerKindFor("adult_volunteer"), "adult");
});

test("csv cells with commas, quotes or newlines are quoted", () => {
  assert.equal(toCsv([["Name", "Note"], ["Lee, Jo", 'said "hi"'], [null, 3]]), 'Name,Note\r\n"Lee, Jo","said ""hi"""\r\n,3');
});
