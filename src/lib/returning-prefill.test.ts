import assert from "node:assert/strict";
import test from "node:test";

import type { FormField } from "./forms.ts";
import {
  buildReturningPrefill,
  importedAnswers,
  isCarriedOver,
  issueReturningLinkToken,
  issueReturningSession,
  returningSecret,
  verifyReturningLinkToken,
  verifyReturningSession,
  type FamilyOnFile,
} from "./returning-prefill.ts";
import { returningLinkEmail, returningLinkOpenPath } from "./returning-link-email.ts";

let order = 0;
function field(field_key: string, field_type: FormField["field_type"], extra: Partial<FormField> = {}): FormField {
  order += 1;
  return {
    id: field_key, camp_id: "c", form_id: "f", field_key, label: extra.label ?? field_key, help_text: null,
    field_type, required: true, options: [], visible_when: null, section: null, display_order: order, ...extra,
  };
}

// The shape of Camp Hope's 2027 returning-family form.
const fields: FormField[] = [
  field("guardian_first_name", "text"),
  field("guardian_last_name", "text"),
  field("guardian_email", "email"),
  field("guardian_phone", "phone"),
  field("address_street", "text"),
  field("address_city", "text"),
  field("address_state", "text"),
  field("address_zip", "text"),
  field("second_parent_guardian_email", "email"),
  field("are_you_affiliated_with_a_church_or_community_if", "text"),
  field("camper_count", "select", { options: ["1", "2", "3", "4", "5"] }),
  field("camper_first_name", "text", { repeat_count_field: "camper_count" }),
  field("camper_last_name", "text", { repeat_count_field: "camper_count" }),
  field("camper_gender", "select", { repeat_count_field: "camper_count", options: ["Male", "Female"] }),
  field("camper_birth_date", "date", { repeat_count_field: "camper_count" }),
  field("camper_age_at_camp", "number", { repeat_count_field: "camper_count", label: "Age Child Will Be At Camp" }),
  field("camper_grade", "select", { repeat_count_field: "camper_count", label: "Last Grade Completed", options: [{ value: "3rd", label: "3rd grade" }] }),
  field("camper_tshirt", "select", { repeat_count_field: "camper_count", label: "T-shirt size", options: ["YS", "YM", "YL"] }),
  field("primary_emergency_contact_first", "text"),
  field("emergency_contact_phone_number", "phone"),
  field("do_you_accept_the_medical_and_health_waiver", "radio", { options: ["Yes"] }),
  field("photo_release_consent", "radio", { options: ["Yes, I consent", "No, I do not consent"] }),
  field("parent_signature", "signature"),
];

const onFile: FamilyOnFile = {
  guardian: { first_name: "Pat", last_name: "Rivers", email: "pat@example.com", phone: "555-0100", street: "1 Elm St", city: "Erie", state: "PA", zip: "16501" },
  campers: [
    { first_name: "Sam", last_name: "Rivers", gender: "male", birth_date: "2016-05-01" },
    { first_name: "Ava", last_name: "Rivers", gender: "female", birth_date: "2014-02-03" },
  ],
  lastAnswers: {
    guardian_phone: "555-9999",
    are_you_affiliated_with_a_church_or_community_if: "St. Mark",
    camper_count: "1",
    camper_first_name__1: "Sam",
    camper_last_name__1: "Rivers",
    camper_tshirt__1: "YM",
    camper_grade__1: "3rd",
    camper_age_at_camp__1: "10",
    photo_release_consent: "Yes, I consent",
    do_you_accept_the_medical_and_health_waiver: "Yes",
    parent_signature: "Pat Rivers",
  },
  imported: { primary_emergency_contact_first: "Lee", are_you_affiliated_with_a_church_or_community_if: "Old parish" },
};

test("a returning family starts with its parent, address, children and last year's answers", () => {
  const a = buildReturningPrefill(fields, onFile);
  assert.equal(a.guardian_first_name, "Pat");
  assert.equal(a.guardian_email, "pat@example.com");
  // The household record is freshest and wins over last year's sheet.
  assert.equal(a.guardian_phone, "555-0100");
  // Last year's form answer wins over the older imported workbook.
  assert.equal(a.are_you_affiliated_with_a_church_or_community_if, "St. Mark");
  assert.equal(a.primary_emergency_contact_first, "Lee");
  assert.equal(a.camper_count, "2");
  // Oldest child first; gender matched to the option's own casing.
  assert.equal(a.camper_first_name__1, "Ava");
  assert.equal(a.camper_gender__1, "Female");
  assert.equal(a.camper_birth_date__1, "2014-02-03");
  assert.equal(a.camper_first_name__2, "Sam");
  // Sam's own per-camper answer follows him from copy 1 last year to copy 2 now.
  assert.equal(a.camper_tshirt__2, "YM");
  assert.equal(a.camper_tshirt__1, undefined);
});

test("agreements, signatures, age and grade are never carried over", () => {
  const a = buildReturningPrefill(fields, onFile);
  for (const key of ["photo_release_consent", "do_you_accept_the_medical_and_health_waiver", "parent_signature", "camper_grade__2", "camper_age_at_camp__2"]) {
    assert.equal(a[key], undefined, key);
  }
  assert.equal(isCarriedOver(field("x_consent", "radio", { options: ["A", "B"] })), false);
  assert.equal(isCarriedOver(field("language", "text")), true);
  assert.equal(isCarriedOver(field("allergies", "textarea")), true);
});

test("a choice no longer offered is left blank instead of carrying a stale value", () => {
  const a = buildReturningPrefill(fields, { ...onFile, lastAnswers: { camper_count: "1", camper_first_name__1: "Sam", camper_last_name__1: "Rivers", camper_tshirt__1: "XXL" } });
  assert.equal(a.camper_tshirt__2, undefined);
});

test("more children than the form allows fills only as many as it offers", () => {
  const many = Array.from({ length: 7 }, (_, i) => ({ first_name: `K${i}`, last_name: "R", gender: null, birth_date: `201${i}-01-01` }));
  const a = buildReturningPrefill(fields, { ...onFile, campers: many, lastAnswers: null });
  assert.equal(a.camper_count, "5");
  assert.equal(a.camper_first_name__5, "K4");
  assert.equal(a.camper_first_name__6, undefined);
});

test("imported workbook columns map to the form's questions and skip blanks", () => {
  assert.deepEqual(importedAnswers({ "Church Affiliation": " St. Mark ", "Primary Emergency Phone": "", "Second Parent Email": "None", "Discount Code": "X" }), {
    are_you_affiliated_with_a_church_or_community_if: "St. Mark",
  });
});

const claims = { campId: "camp-1", familyId: "fam-1", guardianId: "g-1", email: "pat@example.com" };

test("an emailed link verifies for 30 minutes and cannot be used as a session", () => {
  const now = 1_800_000_000;
  const link = issueReturningLinkToken(claims, "s3cret", now)!;
  assert.deepEqual(verifyReturningLinkToken(link, "s3cret", now + 60), claims);
  assert.equal(verifyReturningLinkToken(link, "s3cret", now + 31 * 60), null);
  assert.equal(verifyReturningLinkToken(link, "other", now + 60), null);
  assert.equal(verifyReturningSession(link, "s3cret", now + 60), null);
  const session = issueReturningSession(claims, "s3cret", now)!;
  assert.deepEqual(verifyReturningSession(session, "s3cret", now + 3600), claims);
  assert.equal(verifyReturningLinkToken(session, "s3cret", now + 60), null);
  assert.equal(verifyReturningSession(`${session}x`, "s3cret", now + 60), null);
});

test("the secret falls back to one derived from the service key", () => {
  assert.equal(returningSecret({ PUBLIC_INTAKE_TOKEN_SECRET: "a" }), "a");
  const derived = returningSecret({ SUPABASE_SERVICE_ROLE_KEY: "svc" });
  assert.ok(derived && derived !== "svc" && derived.length === 64);
  assert.equal(returningSecret({}), null);
});

test("the email carries the link; the stored copy does not", () => {
  const m = returningLinkEmail({ campName: "Camp Hope", firstName: "Pat", url: "https://x/y?t=abc" });
  assert.match(m.body, /https:\/\/x\/y\?t=abc/);
  assert.doesNotMatch(m.storedBody, /t=abc/);
  assert.match(m.body, /^Hi Pat,/);
  assert.equal(returningLinkOpenPath("tok", "camphope", null), "/api/register/returning-link/open?t=tok&camp=camphope");
});
