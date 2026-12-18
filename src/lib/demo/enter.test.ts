import { test } from "node:test";
import assert from "node:assert/strict";
import { safeDemoNext } from "./enter.ts";

test("demo entry only lands on staff screens", () => {
  assert.equal(safeDemoNext(undefined), "/admin");
  assert.equal(safeDemoNext("/admin/cabins"), "/admin/cabins");
  assert.equal(safeDemoNext("/nurse/emar"), "/nurse/emar");
  assert.equal(safeDemoNext("/canteen/pos?x=1"), "/canteen/pos?x=1");
  assert.equal(safeDemoNext("https://evil.example"), "/admin");
  assert.equal(safeDemoNext("//evil.example/admin"), "/admin");
  assert.equal(safeDemoNext("/\\evil.example"), "/admin");
  assert.equal(safeDemoNext("/billing"), "/admin");
  assert.equal(safeDemoNext("/administrator"), "/admin");
});
