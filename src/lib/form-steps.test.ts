import { test } from "node:test";
import assert from "node:assert/strict";

import { CAMP_HOPE_FORMS } from "./camp-hope-forms.ts";
import type { ConvertedForm } from "./elexio-convert.ts";
import {
  MAX_STEPS,
  firstStepWithError,
  progressStorageKey,
  progressToSave,
  restoreProgress,
  splitIntoSteps,
  stepHasQuestions,
  stepIndexOf,
  validateStep,
} from "./form-steps.ts";
import { validateSubmission, type FormAudience, type FormField } from "./forms.ts";

let order = 0;
function field(key: string, over: Partial<FormField> = {}): FormField {
  order += 1;
  return {
    id: key,
    camp_id: "camp",
    form_id: "form",
    field_key: key,
    label: key,
    help_text: null,
    field_type: "text",
    required: false,
    options: [],
    visible_when: null,
    section: null,
    display_order: order,
    repeat_count_field: null,
    ...over,
  };
}

function campHope(audience: FormAudience): FormField[] {
  const form = CAMP_HOPE_FORMS.find((f) => f.audience === audience) as ConvertedForm;
  return form.fields.map((f, i) => ({ ...f, id: `f${i}`, camp_id: "camp", form_id: "form", display_order: i }));
}

const titles = (fields: FormField[]) => splitIntoSteps(fields).map((s) => s.title);

test("a form with no sections or headings stays one page", () => {
  const steps = splitIntoSteps([field("a"), field("b"), field("c"), field("d")]);
  assert.equal(steps.length, 1);
  assert.deepEqual(steps[0].fieldKeys, ["a", "b", "c", "d"]);
});

test("steps break where the section changes", () => {
  const fields = [
    ...["a", "b", "c"].map((k) => field(k)),
    ...["d", "e", "f"].map((k) => field(k, { section: "Health" })),
    ...["g", "h", "i"].map((k) => field(k, { section: "Faith" })),
  ];
  assert.deepEqual(titles(fields), ["Your details", "Health", "Faith"]);
});

test("without sections, each titled heading starts a step", () => {
  const fields = [
    field("h1", { field_type: "section_heading", label: "About you" }),
    ...["a", "b", "c"].map((k) => field(k)),
    field("h2", { field_type: "section_heading", label: "Health" }),
    ...["d", "e", "f"].map((k) => field(k)),
  ];
  assert.deepEqual(titles(fields), ["About you", "Health"]);
});

test("tiny sections fold into the step before, or together when they add up", () => {
  const fields = [
    ...["a", "b", "c"].map((k) => field(k, { section: "Contact" })),
    field("waiver", { section: "Waiver" }),
    ...["d", "e", "f"].map((k) => field(k, { section: "Faith" })),
    field("photo", { section: "Photo" }),
    field("cancel", { section: "Cancellation" }),
    field("sign", { section: "Signature" }),
  ];
  const steps = splitIntoSteps(fields);
  assert.deepEqual(
    steps.map((s) => s.title),
    ["Contact", "Faith", "Photo, Cancellation and Signature"]
  );
  assert.deepEqual(steps[0].fieldKeys, ["a", "b", "c", "waiver"]);
});

test("tiny sections at the start fold into the first full step", () => {
  const fields = [
    field("intro", { field_type: "section_heading", section: "Welcome" }),
    ...["a", "b", "c"].map((k) => field(k, { section: "Contact" })),
  ];
  const steps = splitIntoSteps(fields);
  assert.equal(steps.length, 1);
  assert.deepEqual(steps[0].fieldKeys, ["intro", "a", "b", "c"]);
  assert.equal(steps[0].title, "Contact");
});

test("never more than the step limit", () => {
  const fields = Array.from({ length: 12 }, (_, s) =>
    ["a", "b", "c"].map((k) => field(`${k}${s}`, { section: `S${s}` }))
  ).flat();
  const steps = splitIntoSteps(fields);
  assert.equal(steps.length, MAX_STEPS);
  assert.deepEqual(steps.flatMap((s) => s.fieldKeys), fields.map((f) => f.field_key));
});

test("a repeated block stays in one step and its copies map back to it", () => {
  const fields = campHope("new_family");
  const steps = splitIntoSteps(fields);
  const camperStep = stepIndexOf(steps, "camper_first_name");
  assert.equal(stepIndexOf(steps, "camper_grade"), camperStep);
  assert.equal(stepIndexOf(steps, "camper_first_name__3"), camperStep);
  assert.equal(stepIndexOf(steps, "camper_count"), 0);
  assert.equal(stepIndexOf(steps, "nope__2"), -1);
});

test("Camp Hope forms split into sensible steps, every field exactly once", () => {
  for (const audience of ["new_family", "returning_family", "new_adult", "returning_adult", "teen_volunteer"] as const) {
    const fields = campHope(audience);
    const steps = splitIntoSteps(fields);
    assert.ok(steps.length >= 3 && steps.length <= MAX_STEPS, `${audience}: ${steps.length} steps`);
    assert.deepEqual(steps.flatMap((s) => s.fieldKeys).sort(), fields.map((f) => f.field_key).sort(), audience);
  }
  assert.deepEqual(titles(campHope("new_family")), [
    "Your details",
    "Camper",
    "Emergency Contacts",
    "Medical and Health, Photo Release and Camp Hope Cancellation Policy",
  ]);
  assert.deepEqual(titles(campHope("new_adult")), [
    "Volunteer",
    "Additional Volunteer Information",
    "Volunteer Experience",
    "Adult Reference and Photo Release",
    "Faith Life",
  ]);
});

test("step validation checks only that step's shown required questions", () => {
  const fields = [
    field("name", { required: true, section: "You" }),
    field("email", { required: true, field_type: "email", section: "You" }),
    field("has_allergy", { field_type: "checkbox", section: "You" }),
    field("allergy", { required: true, section: "Health", visible_when: { field: "has_allergy", op: "is_true" } }),
    field("doctor", { required: true, section: "Health" }),
    field("notes", { section: "Health" }),
  ];
  const steps = splitIntoSteps(fields);
  assert.equal(steps.length, 2);

  const first = validateStep(fields, steps, 0, { email: "bad" });
  assert.equal(first.ok, false);
  assert.deepEqual(Object.keys(first.ok ? {} : first.errors).sort(), ["email", "name"]);

  assert.deepEqual(validateStep(fields, steps, 0, { name: "Ann", email: "a@b.co" }), { ok: true });

  // The allergy question is hidden, so it never blocks the health step.
  const health = validateStep(fields, steps, 1, { has_allergy: false });
  assert.deepEqual(Object.keys(health.ok ? {} : health.errors), ["doctor"]);
  const shown = validateStep(fields, steps, 1, { has_allergy: true });
  assert.deepEqual(Object.keys(shown.ok ? {} : shown.errors).sort(), ["allergy", "doctor"]);
});

test("step validation covers each camper copy, and errors find their step", () => {
  const fields = campHope("new_family");
  const steps = splitIntoSteps(fields);
  const camperStep = stepIndexOf(steps, "camper_first_name");
  const answers = { camper_count: "2", camper_first_name__1: "Sam" };
  const result = validateStep(fields, steps, camperStep, answers);
  assert.equal(result.ok, false);
  const keys = Object.keys(result.ok ? {} : result.errors);
  assert.ok(keys.includes("camper_first_name__2"));
  assert.ok(!keys.includes("camper_first_name__1"));
  assert.ok(keys.every((k) => stepIndexOf(steps, k) === camperStep));

  const all = validateSubmission(fields, answers);
  assert.equal(firstStepWithError(steps, all.ok ? {} : all.errors), 0);
  assert.equal(firstStepWithError(steps, {}), -1);
});

test("a camper step with no campers chosen has nothing to answer", () => {
  const fields = campHope("new_family");
  const steps = splitIntoSteps(fields);
  const camperStep = stepIndexOf(steps, "camper_first_name");
  // "How did you hear" folds into the camper step, so it still has a question.
  assert.equal(stepHasQuestions(fields, steps, camperStep, {}), true);
  const returning = campHope("returning_family");
  const rSteps = splitIntoSteps(returning);
  const rCamper = stepIndexOf(rSteps, "camper_first_name");
  assert.equal(stepHasQuestions(returning, rSteps, rCamper, {}), false);
  assert.equal(stepHasQuestions(returning, rSteps, rCamper, { camper_count: "1" }), true);
});

test("saved progress keeps answers and step but never files or signatures", () => {
  const fields = [
    field("name", { section: "You" }),
    field("count", { field_type: "number", section: "You" }),
    field("kid", { section: "Kids", repeat_count_field: "count" }),
    field("upload", { field_type: "file", section: "Kids" }),
    field("sign", { field_type: "signature", section: "Kids" }),
  ];
  const saved = progressToSave(
    fields,
    { name: "Ann", count: "2", kid__1: "A", kid__2: "B", kid__5: "stale", upload: "x.pdf", sign: "Ann", junk: "x" },
    1,
    new Date("2026-12-03T00:00:00Z")
  );
  assert.deepEqual(saved, {
    answers: { name: "Ann", count: "2", kid__1: "A", kid__2: "B" },
    step: 1,
    savedAt: "2026-12-03T00:00:00.000Z",
  });

  const steps = splitIntoSteps(fields);
  const restored = restoreProgress(fields, steps, JSON.parse(JSON.stringify({ ...saved, answers: { ...saved.answers, upload: "y.pdf", name: { bad: 1 } } })));
  assert.ok(restored);
  assert.equal(restored.answers.kid__2, "B");
  assert.equal(restored.answers.upload, "");
  assert.equal(restored.answers.name, "");
  assert.equal(restored.step, Math.min(1, steps.length - 1));
});

test("restoring ignores garbage and clamps the step", () => {
  const fields = [field("a", { section: "X" }), field("b", { section: "X" }), field("c", { section: "X" })];
  const steps = splitIntoSteps(fields);
  assert.equal(restoreProgress(fields, steps, null), null);
  assert.equal(restoreProgress(fields, steps, "text"), null);
  assert.equal(restoreProgress(fields, steps, { answers: [] }), null);
  assert.equal(restoreProgress(fields, steps, { answers: { a: "1" }, step: 99 })?.step, 0);
  assert.equal(restoreProgress(fields, steps, { answers: { a: "1" }, step: -3 })?.step, 0);
});

test("the storage key changes with camp, form and version", () => {
  assert.equal(progressStorageKey("camp", "form", 2), "camperroster:form-progress:camp:form:v2");
  assert.notEqual(progressStorageKey("camp", "form", 2), progressStorageKey("camp", "form", 3));
});
