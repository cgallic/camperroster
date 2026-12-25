import assert from "node:assert/strict";
import test from "node:test";

import { navigationForRole, STAFF_NAVIGATION } from "./staff-navigation.ts";

function hrefs(role: Parameters<typeof navigationForRole>[0]) {
  return navigationForRole(role).map((item) => item.href);
}

test("directors can discover every signed-in operational module", () => {
  assert.deepEqual(hrefs("director"), [
    "/admin",
    "/admin/intake",
    "/admin/forms",
    "/admin/cabins",
    "/admin/returning",
    "/admin/import",
    "/admin/finance",
    "/admin/mail",
    "/admin/bunk-notes",
    "/admin/documents",
    "/admin/exports",
    "/admin/history",
    "/nurse/emar",
    "/counselor",
    "/admin/checkin",
    "/admin/meetings",
    "/canteen/pos",
    "/admin/staff",
    "/admin/settings",
    "/billing",
    "/admin/activity",
    "/admin/camps/new",
  ]);
});

test("a camp that switched off bunk notes and canteen does not see them; missing switches change nothing", () => {
  const off = navigationForRole("director", { bunk_notes: false, canteen: false, camper_photos: false }).map((i) => i.href);
  assert.ok(!off.includes("/admin/bunk-notes"));
  assert.ok(!off.includes("/canteen/pos"));
  assert.ok(off.includes("/admin/mail"));
  assert.deepEqual(navigationForRole("director", {}), navigationForRole("director"));
});

test("registrars see operational tools but not director-only account controls", () => {
  const registrar = hrefs("registrar");
  assert.ok(registrar.includes("/admin"));
  assert.ok(registrar.includes("/admin/intake"));
  assert.ok(registrar.includes("/admin/returning"));
  assert.ok(!registrar.includes("/admin/history"));
  assert.ok(registrar.includes("/counselor"));
  assert.ok(registrar.includes("/canteen/pos"));
  assert.ok(!registrar.includes("/nurse/emar"));
  assert.ok(!registrar.includes("/admin/staff"));
  assert.ok(!registrar.includes("/billing"));
});

test("specialist roles only see destinations admitted by their area guards", () => {
  assert.deepEqual(hrefs("nurse"), ["/nurse/emar", "/counselor"]);
  assert.deepEqual(hrefs("counselor"), ["/counselor", "/canteen/pos"]);
  assert.deepEqual(hrefs("red_shirt"), ["/counselor", "/admin/meetings"]);
  assert.deepEqual(hrefs("staff"), ["/counselor", "/admin/checkin", "/canteen/pos"]);
});

test("every role lands on a page it can open", async () => {
  const { homeForRole } = await import("./staff-navigation.ts");
  assert.equal(homeForRole("director"), "/admin");
  assert.equal(homeForRole("registrar"), "/admin");
  assert.equal(homeForRole("nurse"), "/nurse/emar");
  assert.equal(homeForRole("staff"), "/counselor");
  assert.equal(homeForRole("counselor"), "/counselor");
  assert.equal(homeForRole("red_shirt"), "/counselor");
});

test("grouped pages sit next to each other so each sub-menu is one block", () => {
  const groups = STAFF_NAVIGATION.map((item) => item.group ?? item.href);
  const seen = new Set<string>();
  groups.forEach((group, index) => {
    if (index > 0 && groups[index - 1] === group) return;
    assert.ok(!seen.has(group), `${group} is split in two`);
    seen.add(group);
  });
});

test("a director's menu bar is seven entries, not twenty-one", async () => {
  const { navigationEntries } = await import("./staff-navigation.ts");
  const entries = navigationEntries(navigationForRole("director"));
  assert.deepEqual(
    entries.map((e) => (e.kind === "group" ? e.name : e.item.label)),
    ["Home", "Registration", "Finance", "Mail", "Records", "Camp days", "Camp admin"],
  );
});

test("the pages Camp Hope uses are one click from the bar or inside a named menu", async () => {
  const { navigationEntries } = await import("./staff-navigation.ts");
  const entries = navigationEntries(navigationForRole("director"));
  const where = (href: string) =>
    entries.find((e) => (e.kind === "link" ? e.item.href === href : e.items.some((i) => i.href === href)));
  for (const href of ["/admin/intake", "/admin/forms", "/admin/cabins", "/admin/documents", "/admin/meetings", "/admin/returning", "/admin/mail", "/admin/exports"]) {
    assert.ok(where(href), `${href} is missing from the menu`);
  }
  const reg = where("/admin/intake");
  assert.equal(reg?.kind === "group" && reg.name, "Registration");
});

test("short menus (nurse, counselor, red shirt, staff) are plain links with no sub-menus", async () => {
  const { navigationEntries } = await import("./staff-navigation.ts");
  for (const role of ["nurse", "counselor", "red_shirt", "staff"] as const) {
    assert.ok(navigationEntries(navigationForRole(role)).every((e) => e.kind === "link"), role);
  }
});
