import assert from "node:assert/strict";
import test from "node:test";

import { buildVolunteerApplication, isVolunteerAudience } from "./form-volunteer-intake.ts";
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
