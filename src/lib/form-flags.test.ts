import assert from "node:assert/strict";
import test from "node:test";

import {
  attachRegistrations,
  defaultFlagRule,
  describeFlag,
  evaluateFlags,
  normalizeFlagRule,
  readStoredFlags,
  type FlaggableField,
} from "./form-flags.ts";

let order = 0;
function field(partial: Partial<FlaggableField> & Pick<FlaggableField, "field_key" | "field_type">): FlaggableField {
  order += 1;
  return {
    id: `id_${partial.field_key}`,
    label: partial.field_key,
    options: [],
    visible_when: null,
    section: null,
    display_order: order,
    repeat_count_field: null,
    flag_when: null,
    flag_label: null,
    ...partial,
  };
}

test("rules are read defensively", () => {
  assert.deepEqual(normalizeFlagRule({ op: "any" }), { op: "any" });
  assert.deepEqual(normalizeFlagRule({ op: "eq", value: " Yes " }), { op: "eq", value: "Yes" });
  assert.deepEqual(normalizeFlagRule({ op: "in", values: ["ADHD", "", 3] }), { op: "in", values: ["ADHD", "3"] });
  assert.equal(normalizeFlagRule(null), null);
  assert.equal(normalizeFlagRule(undefined), null);
  assert.equal(normalizeFlagRule({ op: "eq", value: "" }), null);
  assert.equal(normalizeFlagRule({ op: "gt", value: 3 }), null);
  assert.equal(normalizeFlagRule([]), null);
});

test("default rule follows the question type", () => {
  assert.deepEqual(defaultFlagRule("checkbox"), { op: "eq", value: "Yes" });
  assert.deepEqual(defaultFlagRule("radio"), { op: "in", values: [] });
  assert.deepEqual(defaultFlagRule("textarea"), { op: "any" });
});

test("no flagged questions raises nothing", () => {
  const fields = [field({ field_key: "notes", field_type: "textarea" })];
  assert.deepEqual(evaluateFlags(fields, { notes: "Takes meds" }), []);
});

test("yes/no radio flags only on the chosen answer, with the staff reason", () => {
  const fields = [
    field({
      field_key: "takes_prescription",
      label: "Does your child take prescription medication?",
      field_type: "radio",
      options: ["Yes", "No"],
      flag_when: { op: "eq", value: "Yes" },
      flag_label: "Prescription medication",
    }),
  ];
  assert.deepEqual(evaluateFlags(fields, { takes_prescription: "Yes" }), [
    { field_key: "takes_prescription", label: "Prescription medication", answer: "Yes" },
  ]);
  assert.deepEqual(evaluateFlags(fields, { takes_prescription: "yes" }).length, 1);
  assert.deepEqual(evaluateFlags(fields, { takes_prescription: "No" }), []);
  assert.deepEqual(evaluateFlags(fields, {}), []);
});

test("multiselect flags on any chosen option in the list", () => {
  const fields = [
    field({
      field_key: "needs",
      field_type: "multiselect",
      options: ["ADHD", "Autism", "None"],
      flag_when: { op: "in", values: ["ADHD", "Autism"] },
    }),
  ];
  assert.equal(evaluateFlags(fields, { needs: ["None"] }).length, 0);
  assert.deepEqual(evaluateFlags(fields, { needs: ["None", "ADHD"] }), [{ field_key: "needs", label: "needs", answer: "None, ADHD" }]);
  // An "in" with nothing chosen yet flags nothing.
  const empty = [{ ...fields[0], flag_when: { op: "in", values: [] } }];
  assert.equal(evaluateFlags(empty, { needs: ["ADHD"] }).length, 0);
});

test("checkbox flags when checked", () => {
  const fields = [field({ field_key: "has_aide", label: "Has an aide in school", field_type: "checkbox", flag_when: { op: "eq", value: "Yes" } })];
  assert.deepEqual(evaluateFlags(fields, { has_aide: true }), [{ field_key: "has_aide", label: "Has an aide in school", answer: "Yes" }]);
  assert.equal(evaluateFlags(fields, { has_aide: false }).length, 0);
});

test("text flags on any non-empty answer", () => {
  const fields = [field({ field_key: "allergies", field_type: "textarea", flag_when: { op: "any" }, flag_label: "Allergies" })];
  assert.equal(evaluateFlags(fields, { allergies: "   " }).length, 0);
  assert.equal(evaluateFlags(fields, { allergies: "None." }).length, 0);
  assert.equal(evaluateFlags(fields, { allergies: "N/A" }).length, 0);
  assert.deepEqual(evaluateFlags(fields, { allergies: "Peanuts" }), [{ field_key: "allergies", label: "Allergies", answer: "Peanuts" }]);
});

test("a hidden question never flags", () => {
  const fields = [
    field({ field_key: "any_meds", field_type: "radio", options: ["Yes", "No"] }),
    field({
      field_key: "which_meds",
      field_type: "textarea",
      visible_when: { field: "any_meds", op: "eq", value: "Yes" },
      flag_when: { op: "any" },
    }),
  ];
  assert.equal(evaluateFlags(fields, { any_meds: "No", which_meds: "left over" }).length, 0);
  assert.equal(evaluateFlags(fields, { any_meds: "Yes", which_meds: "Ritalin" }).length, 1);
});

test("repeated camper questions flag per camper and name the camper", () => {
  const fields = [
    field({ field_key: "camper_count", field_type: "select", options: ["1", "2", "3"] }),
    field({ field_key: "camper_first_name", field_type: "text", repeat_count_field: "camper_count" }),
    field({
      field_key: "camper_meds",
      label: "Daily medication?",
      field_type: "radio",
      options: ["Yes", "No"],
      repeat_count_field: "camper_count",
      flag_when: { op: "eq", value: "Yes" },
    }),
  ];
  const answers = {
    camper_count: "2",
    camper_first_name__1: "Ava",
    camper_meds__1: "No",
    camper_first_name__2: "Ben",
    camper_meds__2: "Yes",
    // A third camper left over from changing the count does not count.
    camper_first_name__3: "Cal",
    camper_meds__3: "Yes",
  };
  const flags = evaluateFlags(fields, answers);
  assert.deepEqual(flags, [
    { field_key: "camper_meds__2", label: "Daily medication?", answer: "Yes", camper_index: 2, camper_name: "Ben" },
  ]);
  assert.equal(describeFlag(flags[0]), "Daily medication? (Ben): Yes");
  assert.deepEqual(attachRegistrations(flags, ["r1", "r2"])[0].registration_id, "r2");
});

test("household-level flags go on the first registration", () => {
  const flags = attachRegistrations([{ field_key: "x", label: "X", answer: "Yes" }], ["r1", "r2"]);
  assert.equal(flags[0].registration_id, "r1");
  assert.equal(attachRegistrations([{ field_key: "x", label: "X", answer: "Yes" }], [])[0].registration_id, undefined);
});

test("stored flags are read defensively", () => {
  assert.deepEqual(readStoredFlags(null), []);
  assert.deepEqual(readStoredFlags([{ nope: 1 }, { field_key: "a", label: "A", answer: "Yes", camper_index: 2 }]), [
    { field_key: "a", label: "A", answer: "Yes", camper_index: 2 },
  ]);
  assert.equal(describeFlag({ field_key: "a", label: "A", answer: "", camper_index: 2 }), "A (camper 2)");
});
