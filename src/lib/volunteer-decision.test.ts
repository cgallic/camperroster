import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { addressing } from "./email.ts";
import { buildAcceptanceEmail, decisionError, defaultAcceptanceTemplate, volunteerAudience } from "./volunteer-decision.ts";

test("a current application can be accepted or not accepted", () => {
  for (const status of [null, "submitted", "references_pending"]) {
    assert.equal(decisionError(status, "accepted"), null);
    assert.equal(decisionError(status, "not_accepted"), null);
  }
  // Changing your mind is allowed either way.
  assert.equal(decisionError("not_accepted", "accepted"), null);
  assert.equal(decisionError("accepted", "not_accepted"), null);
});

test("past volunteers and repeat decisions are refused", () => {
  assert.match(decisionError("past_volunteer", "accepted") ?? "", /past season/);
  assert.match(decisionError("past_volunteer", "not_accepted") ?? "", /past season/);
  assert.match(decisionError("accepted", "accepted") ?? "", /Already accepted/);
  assert.match(decisionError("not_accepted", "not_accepted") ?? "", /Already marked/);
});

test("teen or adult comes from the teen form label, then age", () => {
  const today = new Date("2026-12-02T12:00:00");
  assert.equal(volunteerAudience({ role_applied: "Teen Volunteer: Service Crew", birth_date: "2000-01-01" }, today), "teen");
  assert.equal(volunteerAudience({ role_applied: "New Adult Volunteer", birth_date: "2010-05-01" }, today), "teen");
  assert.equal(volunteerAudience({ role_applied: "Kitchen", birth_date: "1990-05-01" }, today), "adult");
  assert.equal(volunteerAudience({ role_applied: "Kitchen", birth_date: null }, today), "adult");
});

test("the default adult email reads as specified and waits for the camp's steps", () => {
  const email = buildAcceptanceEmail({
    audience: "adult",
    template: null,
    campName: "Camp Hope",
    firstName: "Ana",
    lastName: "Diaz",
    email: "ana@example.com",
    directorEmail: "director@example.com",
    directorCcEmails: ["Director@example.com", "office@example.com", "not-an-email"],
  });
  assert.equal(email.subject, "You're confirmed to serve at Camp Hope");
  assert.match(email.body, /^Hi Ana,/);
  assert.match(email.body, /We're glad to confirm you as a volunteer\./);
  assert.match(email.body, /adult volunteers \(18\+\) need to finish a few steps/);
  assert.match(email.body, /by July 1/);
  assert.match(email.body, /Reply to this email with any questions\./);
  assert.deepEqual(email.unresolved, ["requirements_list"]);
  assert.equal(email.problems.length, 1);
  assert.doesNotMatch(email.body, /—/, "no em-dashes");

  assert.deepEqual(
    email.recipients.map((r) => [r.email, Boolean(r.cc), Boolean(r.replyTo)]),
    [
      ["ana@example.com", false, false],
      ["director@example.com", true, true],
      ["office@example.com", true, false],
    ],
  );
  assert.deepEqual(addressing(email.recipients, "camp@example.com"), {
    to: ["ana@example.com"],
    cc: ["director@example.com", "office@example.com"],
    replyTo: ["director@example.com"],
  });
});

test("a camp template with its steps filled in is ready to send", () => {
  const template = {
    subject: defaultAcceptanceTemplate("adult").subject,
    body: defaultAcceptanceTemplate("adult").body.replace("{{requirements_list}}", "https://example.com/steps"),
  };
  const email = buildAcceptanceEmail({
    audience: "adult",
    template,
    campName: "Camp Hope",
    firstName: " Ana ",
    email: "ana@example.com",
    directorEmail: null,
  });
  assert.deepEqual(email.problems, []);
  assert.match(email.body, /https:\/\/example\.com\/steps/);
  assert.match(email.body, /^Hi Ana,/);
  assert.equal(email.recipients.length, 1);
});

test("the teen variant mentions the recommendation form", () => {
  const email = buildAcceptanceEmail({
    audience: "teen",
    template: null,
    campName: "Camp Hope",
    firstName: "Sam",
    email: "sam@example.com",
    directorEmail: "director@example.com",
  });
  assert.match(email.body, /teen volunteer/);
  assert.match(email.body, /recommendation form/);
  assert.deepEqual(email.unresolved, ["recommendation_form"]);
});

test("an application without a valid email cannot be sent", () => {
  const email = buildAcceptanceEmail({
    audience: "adult",
    template: { subject: "Hi", body: "Welcome {{first_name}}" },
    campName: "Camp Hope",
    firstName: "Ana",
    email: "nope",
    directorEmail: "director@example.com",
  });
  assert.deepEqual(email.problems, ["This application has no valid email address."]);
});

test("Camp Hope's seeded templates are the defaults with its own links filled in", () => {
  const sql = readFileSync(
    new URL("../../supabase/migrations/20261202130200_volunteer_acceptance_email.sql", import.meta.url),
    "utf8",
  );
  const bodies = [...sql.matchAll(/\$body\$([\s\S]*?)\$body\$/g)].map((m) => m[1]);
  assert.equal(bodies.length, 2);
  const [adult, teen] = bodies;
  const [adultHead, adultTail] = defaultAcceptanceTemplate("adult").body.split("{{requirements_list}}");
  assert.ok(adult.startsWith(adultHead) && adult.endsWith(adultTail));
  assert.match(adult, /docs\.google\.com\/document\/d\/1iTb1x99kkmPN1uIwtYP9Jkue3UntbBePSTEP-QooTfQ/);
  const [teenHead, teenTail] = defaultAcceptanceTemplate("teen").body.split("{{recommendation_form}}");
  assert.ok(teen.startsWith(teenHead) && teen.endsWith(teenTail));
  for (const body of bodies) {
    const email = buildAcceptanceEmail({
      audience: "adult",
      template: { subject: "s", body },
      campName: "Camp Hope",
      firstName: "Ana",
      email: "ana@example.com",
      directorEmail: null,
    });
    assert.deepEqual(email.problems, []);
  }
});
