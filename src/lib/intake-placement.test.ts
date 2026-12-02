import assert from "node:assert/strict";
import test from "node:test";

import { chooseCabin } from "./intake-placement.ts";

const cabins = [
  { id: "g2", gender: "female", min_grade: 2, max_grade: 2, capacity: 2 },
  { id: "b2", gender: "male", min_grade: 2, max_grade: 2, capacity: 12 },
  { id: "g2b", gender: "female", min_grade: 2, max_grade: 2, capacity: 12 },
];

test("places a camper in the first matching cabin with a free bed", () => {
  assert.equal(chooseCabin(cabins, new Map(), "Female", 2), "g2");
  assert.equal(chooseCabin(cabins, new Map(), "male", 2), "b2");
});

test("skips a full cabin and falls through to the next match", () => {
  assert.equal(chooseCabin(cabins, new Map([["g2", 2]]), "female", 2), "g2b");
});

test("returns null when no cabin covers the grade or gender, or all are full", () => {
  assert.equal(chooseCabin(cabins, new Map(), "female", 9), null);
  assert.equal(chooseCabin(cabins, new Map(), "", 2), null);
  assert.equal(chooseCabin(cabins, new Map([["g2", 2], ["g2b", 12]]), "female", 2), null);
});
