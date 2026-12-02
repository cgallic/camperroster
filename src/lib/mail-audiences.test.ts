import assert from "node:assert/strict";
import test from "node:test";

import {
  allFamilyRecipients,
  appendFormLinks,
  formLinksFor,
  isOnFileAudience,
  onFileAudienceLabel,
  pastVolunteerRecipients,
  returningFamilyRecipients,
  withoutPastVolunteers,
} from "./mail-audiences.ts";
import type { ReturningCamperRow, ReturningVolunteerRow } from "./returning.ts";

function camper(overrides: Partial<ReturningCamperRow>): ReturningCamperRow {
  return {
    id: "c",
    familyId: "f",
    name: "Kid",
    gradeCompleted: 3,
    householdName: "Household",
    guardianName: "Parent",
    guardianEmail: "parent@example.com",
    guardianPhone: "",
    registered: false,
    ...overrides,
  };
}

function volunteer(overrides: Partial<ReturningVolunteerRow>): ReturningVolunteerRow {
  return { id: "v", name: "Vol", role: "Kitchen", email: "vol@example.com", phone: "", kind: "adult", registered: false, ...overrides };
}

test("returning families: only families with nobody registered, one entry per address", () => {
  const recipients = returningFamilyRecipients([
    camper({ id: "a1", familyId: "fa", name: "Ann", guardianEmail: "Smith@Example.com", householdName: "Smith" }),
    camper({ id: "a2", familyId: "fa", name: "Ben", guardianEmail: "smith@example.com", householdName: "Smith" }),
    // Family B registered one child: the whole family is left off.
    camper({ id: "b1", familyId: "fb", name: "Cal", guardianEmail: "jones@example.com", registered: true }),
    camper({ id: "b2", familyId: "fb", name: "Dee", guardianEmail: "jones2@example.com" }),
    // Same address as a registered camper in another family record.
    camper({ id: "c1", familyId: "fc", name: "Eve", guardianEmail: "JONES@example.com" }),
    // No address on file.
    camper({ id: "d1", familyId: "fd", name: "Fay", guardianEmail: "" }),
  ]);
  assert.deepEqual(recipients.map((r) => r.email), ["Smith@Example.com"]);
  assert.match(recipients[0].context ?? "", /Ann, Ben/);
});

test("returning families: campers without a family record are still matched by address", () => {
  const recipients = returningFamilyRecipients([
    camper({ id: "x", familyId: null, guardianEmail: "solo@example.com" }),
    camper({ id: "y", familyId: null, guardianEmail: "done@example.com", registered: true }),
  ]);
  assert.deepEqual(recipients.map((r) => r.email), ["solo@example.com"]);
});

test("all families on file: every guardian address once, blanks skipped", () => {
  const recipients = allFamilyRecipients([
    { email: "a@example.com", name: "A Parent", householdName: "A" },
    { email: "A@example.com ", name: "A Other", householdName: "A" },
    { email: null, name: "No Mail", householdName: "B" },
    { email: "c@example.com", name: "", householdName: "C" },
  ]);
  assert.deepEqual(recipients.map((r) => r.email), ["a@example.com", "c@example.com"]);
  assert.equal(recipients[1].name, "C");
});

test("past volunteers: drops anyone with a current application under the same address", () => {
  const recipients = pastVolunteerRecipients([
    volunteer({ id: "1", email: "keep@example.com" }),
    volunteer({ id: "2", email: "signed@example.com", registered: true }),
    // Same person on file twice (history row and past_volunteer row).
    volunteer({ id: "3", email: "SIGNED@example.com" }),
    volunteer({ id: "4", email: "keep@example.com" }),
    volunteer({ id: "5", email: "" }),
  ]);
  assert.deepEqual(recipients.map((r) => r.email), ["keep@example.com"]);
});

test("filter-built audiences leave past volunteers out, campers untouched", () => {
  const people = [
    { id: "camper", population: "camper", isPastVolunteer: false },
    { id: "current", population: "adult_volunteer", isPastVolunteer: false },
    { id: "past", population: "adult_volunteer", isPastVolunteer: true },
    { id: "pastTeen", population: "teen_volunteer", isPastVolunteer: true },
  ];
  assert.deepEqual(withoutPastVolunteers(people).map((p) => p.id), ["camper", "current"]);
});

test("form links are absolute and point at the camp's public forms", () => {
  assert.deepEqual(formLinksFor("returning_families", "https://camperroster.com/", "camp-hope"), [
    { label: "Returning family registration", url: "https://camperroster.com/register/returning_family?camp=camp-hope" },
  ]);
  assert.deepEqual(
    formLinksFor("past_volunteers", "https://camperroster.com", "camp-hope").map((l) => l.url),
    [
      "https://camperroster.com/register/returning_adult?camp=camp-hope",
      "https://camperroster.com/register/teen_volunteer?camp=camp-hope",
    ],
  );
});

test("form links are appended once, and not when the body already has them", () => {
  const links = formLinksFor("returning_families", "https://x.test", "c");
  const once = appendFormLinks("Hello\n\n", links);
  assert.equal(once, "Hello\n\nRegister here: https://x.test/register/returning_family?camp=c");
  assert.equal(appendFormLinks(once, links), once);
  const both = appendFormLinks("Hi", formLinksFor("past_volunteers", "https://x.test", "c"));
  assert.match(both, /Adult volunteers: .*returning_adult/);
  assert.match(both, /Teen volunteers: .*teen_volunteer/);
});

test("audience keys and labels", () => {
  assert.equal(isOnFileAudience("returning_families"), true);
  assert.equal(isOnFileAudience("everyone"), false);
  assert.equal(isOnFileAudience(null), false);
  assert.equal(
    onFileAudienceLabel("returning_families", "2026", "2027"),
    "Returning families from 2026 who haven't registered for 2027",
  );
});
