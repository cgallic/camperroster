import assert from "node:assert/strict";
import test from "node:test";

import {
  RELATIONSHIP_NOT_STATED,
  buildVolunteerApplication,
  buildVolunteerReference,
  isVolunteerAudience,
  parseReferenceText,
} from "./form-volunteer-intake.ts";
import { emailKey } from "./returning.ts";

const answers = {
  volunteer_first_name: " Ana ",
  volunteer_last_name: "Ruiz",
  volunteer_email: "Ana@Example.com",
  volunteer_phone: "555-0100",
  date_of_birth: "1990-04-02",
  please_select_your_preferred_area_of_service: "Counselor",
  adult_reference: "Fr. Tom, 555-0101",
};

test("volunteer audiences are the adult and teen forms only", () => {
  assert.equal(isVolunteerAudience("new_adult"), true);
  assert.equal(isVolunteerAudience("teen_volunteer"), true);
  assert.equal(isVolunteerAudience("new_family"), false);
});

test("maps Camp Hope's volunteer answers to a staff application", () => {
  const app = buildVolunteerApplication("new_adult", answers);
  assert.deepEqual(app, {
    first_name: "Ana",
    last_name: "Ruiz",
    email: "ana@example.com",
    phone: "555-0100",
    birth_date: "1990-04-02",
    role_applied: "New Adult Volunteer: Counselor",
    experience_notes: "Reference: Fr. Tom, 555-0101",
  });
});

test("a form without the applicant keys is stored only", () => {
  assert.equal(buildVolunteerApplication("new_adult", { name: "Ana" }), null);
  assert.equal(buildVolunteerApplication("teen_volunteer", { ...answers, date_of_birth: "" }), null);
});

test("a returning volunteer's new application matches their past record by email", () => {
  // /admin/returning marks a past volunteer registered when a current
  // application has the same emailKey; the new row must store that form.
  const app = buildVolunteerApplication("returning_adult", { ...answers, volunteer_email: " ANA@example.com " });
  assert.ok(app);
  assert.equal(app.email, "ana@example.com");
  assert.equal(emailKey(app.email), emailKey(" Ana@Example.com "));
});

test("Camp Hope's free-text adult reference becomes a reference row", () => {
  assert.deepEqual(buildVolunteerReference(answers), {
    reference_name: "Fr. Tom",
    relationship: RELATIONSHIP_NOT_STATED,
    phone: "555-0101",
    email: null,
  });
  assert.deepEqual(
    parseReferenceText("Jane Doe\n(555) 123-4567\nJane.Doe@Parish.org\nFormer supervisor at St. Mark's"),
    { reference_name: "Jane Doe", relationship: "Former supervisor at St. Mark's", phone: "(555) 123-4567", email: "jane.doe@parish.org" },
  );
  assert.deepEqual(parseReferenceText("Mary Smith - youth minister - 555.222.3333 - mary@church.org"), {
    reference_name: "Mary Smith",
    relationship: "youth minister",
    phone: "555.222.3333",
    email: "mary@church.org",
  });
  assert.deepEqual(parseReferenceText("Bob Lee (coach), cell: 904-555-1212"), {
    reference_name: "Bob Lee",
    relationship: "coach",
    phone: "904-555-1212",
    email: null,
  });
});

test("labelled reference answers win over position", () => {
  assert.deepEqual(
    parseReferenceText("Relationship: neighbor for 10 years\nName: Carla Diaz\nPhone: +1 904 555 0199\nEmail: carla@x.com"),
    { reference_name: "Carla Diaz", relationship: "neighbor for 10 years", phone: "+1 904 555 0199", email: "carla@x.com" },
  );
});

test("separate reference questions map straight across", () => {
  assert.deepEqual(
    buildVolunteerReference({
      reference_name: " Ann Wu ",
      reference_relationship: "Teacher",
      reference_phone: "555-0102",
      reference_email: "Ann@School.edu",
      adult_reference: "ignored, 555-9999",
    }),
    { reference_name: "Ann Wu", relationship: "Teacher", phone: "555-0102", email: "ann@school.edu" },
  );
});

test("no reference row without reference questions or a way to reach them", () => {
  // Camp Hope's teen form has no reference question (it asks for a paper recommendation).
  const teen = { ...answers, adult_reference: undefined as unknown as string };
  assert.equal(buildVolunteerReference(teen), null);
  assert.equal(buildVolunteerReference({ adult_reference: "" }), null);
  assert.equal(parseReferenceText("My pastor, he knows me well"), null);
  assert.equal(parseReferenceText("555-201-0101"), null);
});
