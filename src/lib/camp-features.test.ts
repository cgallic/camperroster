import assert from "node:assert/strict";
import test from "node:test";

import { parseCampFeatures, readCampFeatures } from "./camp-features.ts";

test("a missing or unreadable setting leaves every feature on", () => {
  assert.deepEqual(readCampFeatures({}), { bunk_notes: true, canteen: true, camper_photos: true });
  assert.deepEqual(readCampFeatures(null), { bunk_notes: true, canteen: true, camper_photos: true });
  assert.deepEqual(readCampFeatures("nope"), { bunk_notes: true, canteen: true, camper_photos: true });
});

test("only an explicit false turns a feature off", () => {
  assert.deepEqual(readCampFeatures({ bunk_notes: false, canteen: "false", camper_photos: false }), {
    bunk_notes: false,
    canteen: true,
    camper_photos: false,
  });
});

test("settings must send a boolean for every feature", () => {
  assert.deepEqual(parseCampFeatures({ bunk_notes: false, canteen: false, camper_photos: true }), {
    ok: true,
    data: { bunk_notes: false, canteen: false, camper_photos: true },
  });
  assert.equal(parseCampFeatures({ bunk_notes: false }).ok, false);
  assert.equal(parseCampFeatures(null).ok, false);
});
