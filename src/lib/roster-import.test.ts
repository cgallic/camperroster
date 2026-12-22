import assert from "node:assert/strict";
import test from "node:test";

import {
  buildRows,
  estimateGrade,
  findHeaderRow,
  groupHouseholds,
  guessMapping,
  missingRequiredFields,
  parseCsv,
  parseDate,
  parseGender,
  parseGrade,
  parseZip,
  splitFullName,
  validateHouseholds,
} from "./roster-import.ts";

const TODAY = new Date("2026-12-22T12:00:00Z");

test("parseCsv handles quotes, escaped quotes, CRLF, BOM and tabs", () => {
  assert.deepEqual(parseCsv('\uFEFFa,b\r\n"x, y","say ""hi"""\r\n'), [["a", "b"], ["x, y", 'say "hi"']]);
  assert.deepEqual(parseCsv("a\tb\n1\t2"), [["a", "b"], ["1", "2"]]);
  assert.deepEqual(parseCsv('a,b\n"line1\nline2",2\n'), [["a", "b"], ["line1\nline2", "2"]]);
});

test("guessMapping reads common camp export headers", () => {
  const headers = [
    "Child's First Name", "Child's Last Name", "Date of Birth", "Gender", "Grade Completed",
    "Parent First Name", "Parent Last Name", "Parent Email", "Parent Cell Phone",
    "Second Parent First Name", "Second Parent Email", "Parent 2 Cell",
    "Address Line 1", "Address Line 2", "City", "State", "Zip", "Allergies", "Medications",
    "Emergency Contact Phone", "T-Shirt Size", "Registration Date",
  ];
  const m = guessMapping(headers);
  const byHeader = Object.fromEntries(headers.map((h, i) => [h, m[i]]));
  assert.equal(byHeader["Child's First Name"], "camper_first_name");
  assert.equal(byHeader["Child's Last Name"], "camper_last_name");
  assert.equal(byHeader["Date of Birth"], "birth_date");
  assert.equal(byHeader["Grade Completed"], "grade");
  assert.equal(byHeader["Parent First Name"], "guardian_first_name");
  assert.equal(byHeader["Parent Email"], "guardian_email");
  assert.equal(byHeader["Parent Cell Phone"], "guardian_phone");
  assert.equal(byHeader["Second Parent First Name"], "guardian2_first_name");
  assert.equal(byHeader["Second Parent Email"], "guardian2_email");
  assert.equal(byHeader["Parent 2 Cell"], "guardian2_phone");
  assert.equal(byHeader["Address Line 2"], "address_line2");
  assert.equal(byHeader["Zip"], "zip");
  assert.equal(byHeader["Emergency Contact Phone"], "");
  assert.equal(byHeader["T-Shirt Size"], "");
  assert.equal(byHeader["Registration Date"], "");
});

test("guessMapping: plain names are the camper, mother/father split, each field used once", () => {
  const m = guessMapping(["First Name", "Last Name", "Birthday", "Sex", "Mother Name", "Father Name", "Email", "Email", "Family Name"]);
  assert.equal(m[0], "camper_first_name");
  assert.equal(m[1], "camper_last_name");
  assert.equal(m[2], "birth_date");
  assert.equal(m[3], "gender");
  assert.equal(m[4], "guardian_full_name");
  assert.equal(m[5], "guardian2_full_name");
  assert.equal(m[6], "guardian_email");
  assert.equal(m[7], "");
  assert.equal(m[8], "");
});

test("findHeaderRow skips a title line", () => {
  assert.equal(findHeaderRow([["2025 Camp Roster"], [], ["First Name", "Last Name", "DOB"], ["Ava", "Lee", "5/3/2014"]]), 2);
});

test("parseDate accepts the shapes spreadsheets hold", () => {
  assert.equal(parseDate("2014-05-03", TODAY), "2014-05-03");
  assert.equal(parseDate("5/3/2014", TODAY), "2014-05-03");
  assert.equal(parseDate("05/03/14", TODAY), "2014-05-03");
  assert.equal(parseDate("5/3/98", TODAY), "1998-05-03");
  assert.equal(parseDate("May 3, 2014", TODAY), "2014-05-03");
  assert.equal(parseDate("3 May 2014", TODAY), "2014-05-03");
  assert.equal(parseDate(41762, TODAY), "2014-05-03");
  assert.equal(parseDate(new Date(Date.UTC(2014, 4, 3)), TODAY), "2014-05-03");
  assert.equal(parseDate("2/30/2014", TODAY), null);
  assert.equal(parseDate("soon", TODAY), null);
});

test("gender, grade, zip and name helpers", () => {
  assert.equal(parseGender("F"), "female");
  assert.equal(parseGender("Boy"), "male");
  assert.equal(parseGender("other"), "");
  assert.equal(parseGrade("5th"), 5);
  assert.equal(parseGrade("Rising 3rd grade"), 3);
  assert.equal(parseGrade("K"), 0);
  assert.equal(parseGrade("college"), null);
  assert.equal(parseZip(7054), "07054");
  assert.equal(parseZip("07054"), "07054");
  assert.deepEqual(splitFullName("Lee, Ava"), { first: "Ava", last: "Lee" });
  assert.deepEqual(splitFullName("Ava Marie Lee"), { first: "Ava Marie", last: "Lee" });
  // Born 2014-05-03: 12 on Sep 1 2026 -> 7th grade in the 2026-27 school year.
  assert.equal(estimateGrade("2014-05-03", TODAY), 7);
});

const GRID = [
  ["First Name", "Last Name", "DOB", "Gender", "Grade", "Parent Name", "Parent Email", "Parent Phone", "Address", "City", "State", "Zip", "Allergies"],
  ["Ava", "Lee", "5/3/2014", "F", "5th", "Sam Lee", "SAM@example.com", "555-0100", "1 Oak St", "Dover", "NJ", 7801, "Peanuts"],
  ["Ben", "Lee", "2016-01-09", "M", "", "Sam Lee", "sam@example.com", "", "", "", "", "", "None"],
  [],
  ["Cy", "Diaz", "not sure", "M", "4", "Pat Diaz", "pat@example", "555-0101", "", "", "", "", ""],
  ["Ava", "Lee", "5/3/2014", "F", "5th", "Sam Lee", "sam@example.com", "", "", "", "", "", ""],
  ["Dee", "Ng", "2015-07-01", "Female", "6", "Kim Ng", "", "555-0102", "", "", "", "", ""],
];

test("buildRows flags problems, warnings and repeated campers", () => {
  const mapping = guessMapping(GRID[0] as string[]);
  assert.deepEqual(missingRequiredFields(mapping), []);
  const rows = buildRows(GRID, 0, mapping, TODAY);
  assert.equal(rows.length, 5, "blank row skipped");
  const [ava, ben, cy, avaAgain, dee] = rows;
  assert.deepEqual(ava.problems, []);
  assert.equal(ava.camper.grade, 5);
  assert.equal(ava.guardians[0].email, "sam@example.com");
  assert.equal(ava.guardians[0].first_name, "Sam");
  assert.equal(ava.address.zip, "07801");
  assert.equal(ben.camper.grade, estimateGrade("2016-01-09", TODAY));
  assert.match(ben.warnings[0], /No grade/);
  assert.match(cy.problems[0], /isn't a date/);
  assert.ok(cy.warnings.some((w) => /isn't valid/.test(w)));
  assert.match(avaAgain.problems[0], /Same camper as row 2/);
  assert.equal(avaAgain.line, 6);
  assert.deepEqual(dee.problems, []);
});

test("groupHouseholds puts siblings with the same parent email in one family", () => {
  const rows = buildRows(GRID, 0, guessMapping(GRID[0] as string[]), TODAY);
  const households = groupHouseholds(rows);
  assert.equal(households.length, 2);
  const lee = households.find((h) => h.guardians[0].email === "sam@example.com")!;
  assert.deepEqual(lee.campers.map((c) => c.first_name), ["Ava", "Ben"]);
  assert.equal(lee.guardians.length, 1);
  assert.equal(lee.guardians[0].phone, "555-0100");
  assert.equal(lee.campers[0].health.allergies, "Peanuts");
  assert.equal(lee.campers[1].health.allergies, "", "None is not an allergy");
  const ng = households.find((h) => h.guardians[0].last_name === "Ng")!;
  assert.equal(ng.campers.length, 1);
});

test("validateHouseholds accepts grouped output and rejects bad input", () => {
  const households = groupHouseholds(buildRows(GRID, 0, guessMapping(GRID[0] as string[]), TODAY));
  const ok = validateHouseholds(JSON.parse(JSON.stringify(households)), TODAY);
  assert.equal(ok.error, undefined);
  assert.equal(ok.households?.length, 2);
  assert.ok(validateHouseholds([], TODAY).error);
  const bad = JSON.parse(JSON.stringify(households));
  bad[0].campers[0].birth_date = "2030-01-01";
  assert.match(validateHouseholds(bad, TODAY).error!, /birth date/);
  const bad2 = JSON.parse(JSON.stringify(households));
  bad2[0].campers[0].gender = "x";
  assert.match(validateHouseholds(bad2, TODAY).error!, /gender/);
  const bad3 = JSON.parse(JSON.stringify(households));
  bad3[0].guardians[0].email = "nope";
  assert.match(validateHouseholds(bad3, TODAY).error!, /email/);
});
