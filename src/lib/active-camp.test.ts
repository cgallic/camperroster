import assert from "node:assert/strict";
import test from "node:test";

import { ACTIVE_CAMP_COOKIE_OPTIONS, isCampIdShape, pickActiveMembership, sortMemberships } from "./active-camp.ts";

const HOPE = "52613766-4748-43b3-be34-9aeef50a2a91";
const DEMO = "00000000-0000-4000-8000-000100000001";
const OTHER = "11111111-1111-4111-8111-111111111111";

const rows = [
  { camp_id: DEMO, role: "director", created_at: "2026-12-02T00:00:00Z" },
  { camp_id: HOPE, role: "director", created_at: "2026-09-20T11:11:30Z" },
];

test("no cookie: the earliest membership wins, as before", () => {
  assert.equal(pickActiveMembership(rows, null)?.camp_id, HOPE);
  assert.equal(pickActiveMembership(rows, undefined)?.camp_id, HOPE);
  assert.equal(pickActiveMembership(rows, "")?.camp_id, HOPE);
});

test("a cookie naming a camp the user belongs to is honored", () => {
  assert.equal(pickActiveMembership(rows, DEMO)?.camp_id, DEMO);
  assert.equal(pickActiveMembership(rows, DEMO.toUpperCase())?.camp_id, DEMO);
  assert.equal(pickActiveMembership(rows, HOPE)?.camp_id, HOPE);
});

test("a cookie naming a camp the user does NOT belong to is ignored", () => {
  assert.equal(pickActiveMembership(rows, OTHER)?.camp_id, HOPE);
  const single = [{ camp_id: HOPE, role: "registrar", created_at: "2026-09-20T00:00:00Z" }];
  assert.equal(pickActiveMembership(single, DEMO)?.camp_id, HOPE);
  assert.equal(pickActiveMembership(single, DEMO)?.role, "registrar");
});

test("malformed cookie values fall back to the earliest membership", () => {
  for (const junk of ["demo", "camphope", `${DEMO}x`, "' or 1=1 --", "null"]) {
    assert.equal(pickActiveMembership(rows, junk)?.camp_id, HOPE, junk);
  }
});

test("no memberships: null, whatever the cookie says", () => {
  assert.equal(pickActiveMembership([], DEMO), null);
  assert.equal(pickActiveMembership(null, DEMO), null);
});

test("role comes from the chosen camp's own row", () => {
  const mixed = [
    { camp_id: HOPE, role: "director", created_at: "2026-01-01T00:00:00Z" },
    { camp_id: DEMO, role: "nurse", created_at: "2026-02-01T00:00:00Z" },
  ];
  assert.equal(pickActiveMembership(mixed, DEMO)?.role, "nurse");
  assert.equal(pickActiveMembership(mixed, null)?.role, "director");
});

test("sorting is by created_at, missing timestamps last, stable otherwise", () => {
  const sorted = sortMemberships([
    { camp_id: "c", role: "staff" },
    { camp_id: "b", role: "staff", created_at: "2026-05-01T00:00:00Z" },
    { camp_id: "a", role: "staff", created_at: "2026-01-01T00:00:00Z" },
    { camp_id: "d", role: "staff" },
  ]);
  assert.deepEqual(sorted.map((r) => r.camp_id), ["a", "b", "c", "d"]);
});

test("camp id shape check", () => {
  assert.ok(isCampIdShape(HOPE));
  assert.ok(!isCampIdShape("demo"));
  assert.ok(!isCampIdShape(42));
});

test("cookie is httpOnly, secure and sameSite=lax", () => {
  assert.equal(ACTIVE_CAMP_COOKIE_OPTIONS.httpOnly, true);
  assert.equal(ACTIVE_CAMP_COOKIE_OPTIONS.secure, true);
  assert.equal(ACTIVE_CAMP_COOKIE_OPTIONS.sameSite, "lax");
  assert.equal(ACTIVE_CAMP_COOKIE_OPTIONS.path, "/");
});
