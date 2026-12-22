import assert from "node:assert/strict";
import test from "node:test";

import { buildFamilyIntake, formSupportsFamilyIntake } from "./form-family-intake.ts";
import { buildVolunteerApplication, buildVolunteerReference } from "./form-volunteer-intake.ts";
import { FIELD_TYPES, FORM_AUDIENCES, validateSubmission, type FormAnswers, type FormField } from "./forms.ts";
import { setUpStarterCamp, starterPlan, starterSeasonYear, type StarterForm } from "./starter-camp.ts";

const DEC_2026 = new Date("2026-12-22T12:00:00Z");

function asFields(form: StarterForm): FormField[] {
  return form.fields.map((f, i) => ({ ...f, id: `f${i}`, camp_id: "camp", form_id: "form", display_order: i }));
}

test("a camp signing up in the fall gets next summer; in spring, this summer", () => {
  assert.equal(starterSeasonYear(DEC_2026), 2027);
  assert.equal(starterSeasonYear(new Date("2027-03-10T12:00:00Z")), 2027);
  assert.equal(starterSeasonYear(new Date("2027-09-01T12:00:00Z")), 2028);
});

test("the plan has a season, one week and cabins covering every grade for boys and girls", () => {
  const plan = starterPlan(DEC_2026);
  assert.equal(plan.season.name, "Summer 2027");
  assert.equal(plan.session.start_date, "2027-07-11"); // second Sunday of July 2027
  assert.equal(plan.session.end_date, "2027-07-16");
  assert.equal(new Date(plan.session.start_date).getUTCDay(), 0);
  for (let grade = plan.session.min_grade; grade <= plan.session.max_grade; grade++) {
    for (const gender of ["male", "female"]) {
      assert.ok(plan.cabins.some((c) => c.gender === gender && c.min_grade <= grade && c.max_grade >= grade), `${gender} grade ${grade}`);
    }
  }
  assert.equal(plan.session.capacity, plan.cabins.reduce((s, c) => s + c.capacity, 0));
});

test("one form per audience, with valid, unique question keys", () => {
  const plan = starterPlan(DEC_2026);
  assert.deepEqual(plan.forms.map((f) => f.audience).sort(), [...FORM_AUDIENCES].sort());
  for (const form of plan.forms) {
    const keys = form.fields.map((f) => f.field_key);
    assert.equal(new Set(keys).size, keys.length, `${form.audience} keys are unique`);
    for (const f of form.fields) {
      assert.ok((FIELD_TYPES as readonly string[]).includes(f.field_type) || f.field_type === "radio", `${f.field_key}: ${f.field_type}`);
      assert.match(f.field_key, /^[a-z0-9_]{1,60}$/);
      if (f.repeat_count_field) assert.ok(keys.indexOf(f.repeat_count_field) < keys.indexOf(f.field_key));
    }
    assert.match(form.title, /2027/);
  }
});

test("a filled-in family form creates a household with campers placed by grade", () => {
  for (const form of starterPlan(DEC_2026).forms.filter((f) => f.audience.endsWith("_family"))) {
    const fields = asFields(form);
    assert.ok(formSupportsFamilyIntake(fields), `${form.audience} supports family intake`);
    const answers: FormAnswers = {
      guardian_first_name: "Ana",
      guardian_last_name: "Reyes",
      guardian_email: "ana@example.com",
      guardian_phone: "555-201-0101",
      address_street: "1 Main St",
      address_city: "Lancaster",
      address_state: "PA",
      address_zip: "17601",
      camper_count: "2",
      camper_first_name__1: "Leo",
      camper_last_name__1: "Reyes",
      camper_gender__1: "Male",
      camper_birth_date__1: "2016-04-02",
      camper_grade__1: "5",
      camper_first_name__2: "Mia",
      camper_last_name__2: "Reyes",
      camper_gender__2: "Female",
      camper_birth_date__2: "2018-09-12",
      camper_grade__2: "3",
      emergency_contact_name: "Rosa Reyes",
      emergency_contact_phone: "555-201-0102",
      emergency_contact_relationship: "Aunt",
      medical_treatment_consent: true,
      photo_release: "Yes",
      guardian_signature: "Ana Reyes",
    };
    assert.deepEqual(validateSubmission(fields, answers), { ok: true }, form.audience);
    const intake = buildFamilyIntake(fields, answers);
    assert.ok(intake.ok, form.audience);
    if (intake.ok) {
      assert.deepEqual(intake.payload.campers.map((c) => [c.first_name, c.gender, c.grade]), [["Leo", "male", 5], ["Mia", "female", 3]]);
    }
  }
});

test("filled-in volunteer forms become applications, with a reference where asked", () => {
  const forms = starterPlan(DEC_2026).forms.filter((f) => !f.audience.endsWith("_family"));
  for (const form of forms) {
    const fields = asFields(form);
    const answers: FormAnswers = {
      volunteer_first_name: "Sam",
      volunteer_last_name: "Lee",
      volunteer_email: "Sam@Example.com",
      volunteer_phone: "555-301-0101",
      date_of_birth: form.audience === "teen_volunteer" ? "2010-05-01" : "1990-05-01",
      please_select_your_preferred_area_of_service: "Kitchen",
      reference_name: "Pat Kim",
      reference_relationship: "Coach",
      reference_phone: "555-401-0101",
      emergency_contact_name: "Jo Lee",
      emergency_contact_phone: "555-301-0102",
      background_check_consent: true,
      code_of_conduct: true,
      volunteer_signature: "Sam Lee",
      teen_school_grade: "10",
      parent_name: "Jo Lee",
      parent_email: "jo@example.com",
      parent_phone: "555-301-0102",
      parent_permission: true,
      parent_signature: "Jo Lee",
    };
    assert.deepEqual(validateSubmission(fields, answers), { ok: true }, form.audience);
    const app = buildVolunteerApplication(form.audience, answers);
    assert.ok(app, form.audience);
    assert.equal(app.email, "sam@example.com");
    assert.match(app.role_applied, /Kitchen/);
    const asksReference = form.fields.some((f) => f.field_key === "reference_name");
    assert.equal(asksReference, form.audience !== "returning_adult");
    if (asksReference) assert.equal(buildVolunteerReference(answers)?.reference_name, "Pat Kim");
  }
});

/** A minimal stand-in for the Supabase client: records inserts, answers selects. */
function fakeDb(opts: { seasons?: number; failOn?: string } = {}) {
  const log: Array<{ table: string; op: string; rows?: unknown }> = [];
  let id = 0;
  const db = {
    log,
    from(table: string) {
      const chain: Record<string, unknown> = {};
      let op = "select";
      let rows: unknown;
      const self = new Proxy(chain, {
        get(_t, prop: string) {
          if (prop === "then") {
            const result =
              op === "count"
                ? { count: opts.seasons ?? 0, error: null }
                : { data: null, error: opts.failOn === table && op === "insert" ? { message: `${table} failed` } : null };
            if (op !== "count") log.push({ table, op, rows });
            return (resolve: (v: unknown) => void) => resolve(result);
          }
          if (prop === "single") {
            return () => {
              log.push({ table, op, rows });
              if (opts.failOn === table) return Promise.resolve({ data: null, error: { message: `${table} failed` } });
              return Promise.resolve({ data: { id: `${table}-${++id}` }, error: null });
            };
          }
          return (...args: unknown[]) => {
            if (prop === "select" && (args[1] as { head?: boolean } | undefined)?.head) op = "count";
            if (prop === "insert" || prop === "upsert" || prop === "delete") {
              op = prop;
              rows = args[0];
            }
            return self;
          };
        },
      });
      return self;
    },
  };
  return db;
}

test("setUpStarterCamp leaves a camp that already has a season alone", async () => {
  const db = fakeDb({ seasons: 2 });
  const result = await setUpStarterCamp(db, "camp-1", DEC_2026);
  assert.equal(result.status, "skipped");
  assert.equal(db.log.filter((l) => l.op !== "select").length, 0);
});

test("setUpStarterCamp writes an active season, a week, cabins and five draft forms", async () => {
  const db = fakeDb();
  const result = await setUpStarterCamp(db, "camp-1", DEC_2026);
  assert.equal(result.status, "created");
  const inserts = db.log.filter((l) => l.op === "insert");
  const season = inserts.find((l) => l.table === "seasons")!.rows as { is_active: boolean; camp_id: string };
  assert.equal(season.is_active, true);
  assert.equal(season.camp_id, "camp-1");
  const defs = inserts.filter((l) => l.table === "form_definitions").map((l) => l.rows as { published_at: string | null });
  assert.equal(defs.length, 5);
  assert.ok(defs.every((d) => d.published_at === null), "forms start as drafts");
  const cabins = inserts.find((l) => l.table === "cabins")!.rows as { camp_id: string }[];
  assert.equal(cabins.length, 8);
  assert.ok(cabins.every((c) => c.camp_id === "camp-1"));
});

test("setUpStarterCamp undoes the season and week when a form fails", async () => {
  const db = fakeDb({ failOn: "form_fields" });
  await assert.rejects(() => setUpStarterCamp(db, "camp-1", DEC_2026), /form_fields failed/);
  const deletes = db.log.filter((l) => l.op === "delete").map((l) => l.table);
  assert.deepEqual(deletes, ["camp_sessions", "seasons"]);
});

test("each section's questions sit together, so no section is split across the form", () => {
  for (const form of starterPlan(DEC_2026).forms) {
    const seen: (string | null)[] = [];
    for (const f of form.fields) {
      if (seen[seen.length - 1] !== f.section) {
        assert.ok(!seen.includes(f.section) || f.section === null, `${form.audience}: "${f.section}" is split`);
        seen.push(f.section);
      }
    }
  }
});
