import assert from "node:assert/strict";
import test from "node:test";

import {
  answersForCamper,
  camperCopyIndex,
  describeFilters,
  formQuestionFields,
  isYes,
  matchesAll,
  matchesFilter,
  parseDefinition,
  runReport,
  tabulate,
  toCsv,
  type ReportField,
  type ReportRow,
} from "./custom-reports.ts";

const row = (id: string, values: ReportRow["values"]): ReportRow => ({ id, values });

test("equals and is one of compare without case, and look inside lists", () => {
  assert.equal(matchesFilter("Male", { field: "b:gender", op: "eq", value: "male" }), true);
  assert.equal(matchesFilter("Female", { field: "b:gender", op: "eq", value: "male" }), false);
  assert.equal(matchesFilter("Peanuts", { field: "f:x", op: "in", value: ["tree nuts", "peanuts"] }), true);
  assert.equal(matchesFilter(["Kitchen", "Nurse"], { field: "b:serviceAreas", op: "in", value: ["nurse"] }), true);
  assert.equal(matchesFilter(null, { field: "f:x", op: "in", value: ["a"] }), false);
  // An empty "is one of" has not been finished yet, so it does not narrow anything.
  assert.equal(matchesFilter("x", { field: "f:x", op: "in", value: [] }), true);
  assert.equal(matchesFilter(4, { field: "b:grade", op: "eq", value: "4" }), true);
});

test("contains is a case-insensitive substring and never matches a blank", () => {
  assert.equal(matchesFilter("Severe PEANUT allergy", { field: "f:a", op: "contains", value: "peanut" }), true);
  assert.equal(matchesFilter("Bees", { field: "f:a", op: "contains", value: "peanut" }), false);
  assert.equal(matchesFilter(null, { field: "f:a", op: "contains", value: "peanut" }), false);
  assert.equal(matchesFilter(["gluten free", "dairy"], { field: "f:a", op: "contains", value: "dairy" }), true);
});

test("is answered and is empty", () => {
  for (const blank of [null, undefined, "", "   ", []]) {
    assert.equal(matchesFilter(blank, { field: "f:a", op: "empty" }), true, JSON.stringify(blank));
    assert.equal(matchesFilter(blank, { field: "f:a", op: "answered" }), false, JSON.stringify(blank));
  }
  // A "no" is still an answer.
  assert.equal(matchesFilter(false, { field: "f:a", op: "answered" }), true);
  assert.equal(matchesFilter(0, { field: "f:a", op: "answered" }), true);
});

test("yes and no read booleans and the ways forms spell yes", () => {
  for (const yes of [true, "Yes", "yes", "Y", "true", "1", "Yes, I consent", 1, ["Yes"]]) {
    assert.equal(isYes(yes), true, JSON.stringify(yes));
  }
  for (const no of [false, "No", "", null, undefined, 0, "Yesterday"]) {
    assert.equal(isYes(no), false, JSON.stringify(no));
  }
  assert.equal(matchesFilter(null, { field: "b:hasAllergies", op: "no" }), true);
  assert.equal(matchesFilter(true, { field: "b:hasAllergies", op: "no" }), false);
});

test("grade at most / at least read the leading number", () => {
  const atMost4 = { field: "b:grade", op: "lte" as const, value: 4 };
  assert.equal(matchesFilter(4, atMost4), true);
  assert.equal(matchesFilter(5, atMost4), false);
  assert.equal(matchesFilter("3rd grade", atMost4), true);
  assert.equal(matchesFilter(null, atMost4), false);
  assert.equal(matchesFilter("K", atMost4), false);
  assert.equal(matchesFilter(9, { field: "b:grade", op: "gte", value: "9" }), true);
  assert.equal(matchesFilter(8, { field: "b:grade", op: "gte", value: "9" }), false);
});

test("filters combine with AND: every boy under 5th grade with an allergy", () => {
  const rows = [
    row("a", { "b:gender": "male", "b:grade": 3, "b:hasAllergies": true }),
    row("b", { "b:gender": "male", "b:grade": 6, "b:hasAllergies": true }),
    row("c", { "b:gender": "female", "b:grade": 3, "b:hasAllergies": true }),
    row("d", { "b:gender": "male", "b:grade": 2, "b:hasAllergies": false }),
    row("e", { "b:gender": "male", "b:grade": null, "b:hasAllergies": true }),
  ];
  const filters = [
    { field: "b:gender", op: "eq" as const, value: "male" },
    { field: "b:grade", op: "lte" as const, value: 4 },
    { field: "b:hasAllergies", op: "yes" as const },
  ];
  assert.deepEqual(
    rows.filter((r) => matchesAll(r, filters)).map((r) => r.id),
    ["a"],
  );
  assert.equal(matchesAll(rows[0], []), true);
});

test("runReport sorts by a column, blanks last, numbers numerically", () => {
  const rows = [
    row("1", { "b:cabin": "Cabin 10" }),
    row("2", { "b:cabin": null }),
    row("3", { "b:cabin": "Cabin 2" }),
    row("4", { "b:cabin": "Bears" }),
  ];
  const sorted = runReport(rows, { population: "campers", columns: [], filters: [], sortBy: "b:cabin" });
  assert.deepEqual(sorted.map((r) => r.id), ["4", "3", "1", "2"]);
});

const fields: ReportField[] = [
  { key: "b:fullName", label: "Camper name", group: "Camper", kind: "text" },
  {
    key: "b:status",
    label: "Registration status",
    group: "Registration",
    kind: "option",
    options: [{ value: "complete", label: "Complete" }],
  },
  { key: "b:hasAllergies", label: "Has allergies", group: "Health", kind: "yesno" },
];

test("tabulate shows option labels and yes/no, and drops unknown columns", () => {
  const table = tabulate(
    [row("r1", { "b:fullName": "Ann Lee", "b:status": "complete", "b:hasAllergies": true })],
    { population: "campers", columns: ["b:fullName", "f:gone", "b:status", "b:hasAllergies"], filters: [] },
    fields,
  );
  assert.deepEqual(table.headers, ["Camper name", "Registration status", "Has allergies"]);
  assert.deepEqual(table.rows, [["Ann Lee", "Complete", "Yes"]]);
  assert.deepEqual(table.ids, ["r1"]);
});

test("toCsv quotes commas and quotes, and defuses formulas", () => {
  const csv = toCsv(["Name", "Note"], [["Lee, Ann", 'said "hi"'], ["=SUM(A1)", "ok"]]);
  assert.equal(csv, 'Name,Note\r\n"Lee, Ann","said ""hi"""\r\n\'=SUM(A1),ok\r\n');
});

test("parseDefinition keeps only well-formed parts", () => {
  const def = parseDefinition({
    population: "volunteers",
    columns: ["b:fullName", "b:fullName", "nope", 7, "f:shirt_size"],
    filters: [
      { field: "b:age", op: "gte", value: 18 },
      { field: "b:age", op: "drop table", value: 1 },
      { field: "bad key", op: "eq", value: "x" },
      { field: "f:shirt_size", op: "in", value: ["S", 2] },
    ],
    sortBy: "b:fullName",
  });
  assert.deepEqual(def, {
    population: "volunteers",
    columns: ["b:fullName", "f:shirt_size"],
    filters: [
      { field: "b:age", op: "gte", value: 18 },
      { field: "f:shirt_size", op: "in", value: ["S", "2"] },
    ],
    sortBy: "b:fullName",
  });
  assert.equal(parseDefinition(null).population, "campers");
});

test("describeFilters reads like a sentence", () => {
  assert.equal(
    describeFilters(
      [
        { field: "b:hasAllergies", op: "yes" },
        { field: "b:status", op: "in", value: ["complete"] },
      ],
      fields,
    ),
    "Has allergies is yes, Registration status is one of Complete",
  );
});

test("formQuestionFields skips headings and files, one field per key, live label first", () => {
  const out = formQuestionFields([
    {
      title: "New family",
      fields: [
        { field_key: "text_1", label: "", field_type: "section_heading", options: [] },
        { field_key: "food_allergy", label: "Food allergy?", field_type: "radio", options: ["Yes", "No"], display_order: 2 },
        { field_key: "shirt", label: "Shirt size", field_type: "select", options: [{ value: "S", label: "Small" }], display_order: 1 },
        { field_key: "sig", label: "Sign", field_type: "signature", options: [] },
      ],
    },
    {
      title: "Old version",
      fields: [
        { field_key: "food_allergy", label: "Old label", field_type: "radio", options: ["Yes", "No", "Unsure"] },
        { field_key: "agree", label: "I agree", field_type: "checkbox", options: [] },
      ],
    },
  ]);
  assert.deepEqual(
    out.map((f) => [f.key, f.label, f.kind]),
    [
      ["f:shirt", "Shirt size", "option"],
      ["f:food_allergy", "Food allergy?", "option"],
      ["f:agree", "I agree", "yesno"],
    ],
  );
  assert.deepEqual(out[0].options, [{ value: "S", label: "Small" }]);
  assert.deepEqual(
    out[1].options?.map((o) => o.value),
    ["Yes", "No", "Unsure"],
  );
});

test("each camper in a household gets their own copy of the repeated answers", () => {
  const answers = {
    guardian_email: "mom@example.com",
    church: "St. Mary",
    camper_count: "2",
    camper_first_name__1: "Ann",
    camper_last_name__1: "Lee",
    food_allergy__1: "Peanuts",
    camper_first_name__2: "Ben",
    camper_last_name__2: "Lee",
    food_allergy__2: "",
  };
  const submission = { registrationId: "reg-ann", familyId: "fam", answers, submittedAt: "2027-02-15T10:00:00Z" };
  const ben = { registrationId: "reg-ben", familyId: "fam", firstName: "ben", lastName: "LEE", birthDate: null };
  const ann = { registrationId: "reg-ann", familyId: "fam", firstName: "Ann", lastName: "Lee", birthDate: null };

  assert.equal(camperCopyIndex(answers, ben), 2);
  const forBen = answersForCamper([submission], ben);
  assert.equal(forBen.food_allergy, "");
  assert.equal(forBen.church, "St. Mary");
  assert.equal(forBen.camper_first_name, "Ben");

  const forAnn = answersForCamper([submission], ann);
  assert.equal(forAnn.food_allergy, "Peanuts");

  // Another family's sheet is never read.
  const other = { registrationId: "reg-x", familyId: "fam-2", firstName: "Ann", lastName: "Lee", birthDate: null };
  assert.deepEqual(answersForCamper([submission], other), {});
});

test("a direct link with no name match is the first camper; twins split by birth date", () => {
  const answers = {
    camper_first_name__1: "Sam",
    camper_last_name__1: "Ray",
    camper_birth_date__1: "2016-01-01",
    camper_first_name__2: "Sam",
    camper_last_name__2: "Ray",
    camper_birth_date__2: "2018-05-05",
    q__1: "one",
    q__2: "two",
  };
  assert.equal(
    camperCopyIndex(answers, { registrationId: "r", familyId: null, firstName: "Sam", lastName: "Ray", birthDate: "2018-05-05" }),
    2,
  );
  const sub = { registrationId: "r1", familyId: null, answers: { camper_first_name__1: "Samuel", q__1: "x" }, submittedAt: null };
  const out = answersForCamper([sub], { registrationId: "r1", familyId: null, firstName: "Sam", lastName: "Ray", birthDate: null });
  assert.equal(out.q, "x");
});

test("a newer submission's non-blank answer wins", () => {
  const camper = { registrationId: "r", familyId: "f", firstName: "A", lastName: "B", birthDate: null };
  const out = answersForCamper(
    [
      { registrationId: "r", familyId: "f", answers: { meds: "Inhaler", note: "old" }, submittedAt: "2027-03-01" },
      { registrationId: "r", familyId: "f", answers: { meds: "", note: "new" }, submittedAt: "2027-01-01" },
    ],
    camper,
  );
  assert.deepEqual(out, { meds: "Inhaler", note: "old" });
});
