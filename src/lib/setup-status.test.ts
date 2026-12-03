import assert from "node:assert/strict";
import test from "node:test";

import {
  buildActionItems,
  buildSetupChecklist,
  familyDiscountsSet,
  missingCampDetails,
  periodStatus,
  pickVersions,
  publicFormPath,
  type SetupInputs,
} from "./setup-status.ts";

const NOW = new Date("2026-12-02T15:00:00Z");
const OPEN = { visibility: "public" as const, opens_at: "2026-10-15T00:00:00Z", closes_at: "2027-07-01T00:00:00Z" };
const fmt = (iso: string) => iso.slice(0, 10);

test("a public period in its window with a live form is accepting", () => {
  const s = periodStatus({ campOpen: true, period: OPEN, hasPublishedForm: true, now: NOW });
  assert.equal(s.accepting, true);
  assert.equal(s.reason, "accepting");
  assert.equal(s.detail, null);
});

test("the camp switch wins over everything else", () => {
  const s = periodStatus({ campOpen: false, period: OPEN, hasPublishedForm: false, now: NOW });
  assert.equal(s.accepting, false);
  assert.equal(s.reason, "switch_off");
});

test("each not-accepting reason is named", () => {
  const base = { campOpen: true, hasPublishedForm: true, now: NOW, formatDate: fmt };
  assert.equal(periodStatus({ ...base, period: { ...OPEN, visibility: "closed" } }).reason, "closed");
  const early = periodStatus({ ...base, period: { ...OPEN, opens_at: "2027-01-05T00:00:00Z" } });
  assert.equal(early.reason, "not_yet_open");
  assert.equal(early.detail, "Opens 2027-01-05.");
  const late = periodStatus({ ...base, period: { ...OPEN, closes_at: "2026-11-01T00:00:00Z" } });
  assert.equal(late.reason, "window_closed");
  assert.equal(periodStatus({ ...base, hasPublishedForm: false, period: OPEN }).reason, "no_published_form");
});

test("a private-link period is accepting but says who can reach it", () => {
  const s = periodStatus({ campOpen: true, period: { ...OPEN, visibility: "link_only" }, hasPublishedForm: true, now: NOW });
  assert.equal(s.accepting, true);
  assert.equal(s.reason, "private_link");
});

test("a draft is an unpublished version newer than the live one", () => {
  // New Adult Volunteers: v1 live, v2 being edited.
  const a = pickVersions([
    { id: "a1", version: 1, published_at: "2026-11-27T17:15:56Z" },
    { id: "a2", version: 2, published_at: null },
  ]);
  assert.equal(a.live?.id, "a1");
  assert.equal(a.draft?.id, "a2");
  // New Families: v2 live, old v1 left unpublished. Not a draft.
  const f = pickVersions([
    { id: "f1", version: 1, published_at: null },
    { id: "f2", version: 2, published_at: "2026-11-27T17:30:40Z" },
  ]);
  assert.equal(f.live?.id, "f2");
  assert.equal(f.draft, null);
  const none = pickVersions([{ id: "n1", version: 1, published_at: null }]);
  assert.equal(none.live, null);
  assert.equal(none.draft?.id, "n1");
});

test("the public link carries the camp slug and a private token", () => {
  assert.equal(publicFormPath("new_family", "camphope", { visibility: "public" }), "/register/new_family?camp=camphope");
  assert.equal(
    publicFormPath("new_adult", "camphope", { visibility: "link_only", access_token: "abc" }),
    "/register/new_adult?camp=camphope&token=abc",
  );
  assert.equal(publicFormPath("new_family", null, { visibility: "public" }), null);
});

test("needs-your-action lists only non-zero items, in order, with plurals", () => {
  const items = buildActionItems({ waitlist: 2, registrations: 0, volunteers: 1, mail: null, documents: undefined });
  assert.deepEqual(
    items.map((i) => [i.key, i.count, i.label]),
    [
      ["volunteers", 1, "volunteer application waiting"],
      ["waitlist", 2, "people on the waitlist"],
    ],
  );
  assert.deepEqual(buildActionItems({}), []);
  assert.equal(buildActionItems({ drafts: 1 }, { drafts: "/admin/forms/p1" })[0].href, "/admin/forms/p1");
  const flagged = buildActionItems({ registrations: 3, flagged: 2 });
  assert.deepEqual(flagged.map((i) => [i.key, i.label, i.href])[0], ["flagged", "flagged answers to review", "/admin/intake?flagged=1"]);
});

test("family discounts count only when a multi-camper tier is below full price", () => {
  const single = { camper_count: 1, early_cents: 59500, regular_cents: 62500 };
  // Camp Hope today: every tier is an exact multiple.
  const linear = [single, 2, 3, 4].map((n) =>
    typeof n === "number" ? { camper_count: n, early_cents: 59500 * n, regular_cents: 62500 * n } : n,
  );
  assert.equal(familyDiscountsSet(linear), false);
  assert.equal(familyDiscountsSet([single, { camper_count: 2, early_cents: 119000, regular_cents: 115000 }]), true);
  assert.equal(familyDiscountsSet([]), false);
  assert.equal(familyDiscountsSet(null), false);
});

test("missing camp details are named", () => {
  assert.deepEqual(
    missingCampDetails({ name: "Camp Hope", location: "Plainfield, NJ", director_name: "J", director_email: "j@x.org", director_phone: " " }),
    ["director phone"],
  );
  assert.equal(missingCampDetails(null).length, 5);
});

const READY: SetupInputs = {
  camp: { name: "Camp", location: "Town", director_name: "D", director_email: "d@x.org", director_phone: "555" },
  hasActiveSeason: true,
  publishedAudiences: ["returning_family", "new_family", "returning_adult", "new_adult", "teen_volunteer"],
  registrationOpen: true,
  tiers: [
    { camper_count: 1, early_cents: 100, regular_cents: 100 },
    { camper_count: 2, early_cents: 150, regular_cents: 150 },
  ],
  cabinCount: 4,
  onlinePayments: true,
  nonDirectorMembers: 1,
  pendingStaffInvites: 0,
  meetingCount: 1,
};

test("a fully set-up camp ticks every item", () => {
  const items = buildSetupChecklist(READY);
  assert.equal(items.length, 10);
  assert.deepEqual(items.filter((i) => !i.done).map((i) => i.key), []);
});

test("a camp with nothing set up gets a link to fix each item, and missing data is not done", () => {
  const items = buildSetupChecklist({
    camp: null,
    hasActiveSeason: false,
    publishedAudiences: [],
    registrationOpen: false,
    tiers: null,
    cabinCount: null,
    onlinePayments: false,
    nonDirectorMembers: null,
    pendingStaffInvites: null,
    meetingCount: null,
  });
  assert.equal(items.every((i) => !i.done), true);
  assert.equal(items.every((i) => i.href.startsWith("/admin/")), true);
  assert.equal(items.find((i) => i.key === "forms")?.detail, "Set an active season first.");
});

test("Camp Hope today: forms, switch, cabins and pricing done; discounts, payments, meeting left", () => {
  const items = buildSetupChecklist({
    ...READY,
    camp: { ...READY.camp, director_phone: null },
    tiers: [1, 2, 3, 4, 5].map((n) => ({ camper_count: n, early_cents: 59500 * n, regular_cents: 62500 * n })),
    cabinCount: 16,
    onlinePayments: false,
    nonDirectorMembers: 0,
    pendingStaffInvites: 1,
    meetingCount: 0,
  });
  const open = items.filter((i) => !i.done).map((i) => i.key);
  assert.deepEqual(open, ["camp_details", "family_discounts", "payments", "meeting"]);
  const staff = items.find((i) => i.key === "staff");
  assert.equal(staff?.done, true);
  assert.equal(staff?.detail, "Invite sent, not accepted yet.");
});

test("a missing audience form is named", () => {
  const items = buildSetupChecklist({ ...READY, publishedAudiences: ["new_family", "returning_family", "new_adult", "returning_adult"] });
  const forms = items.find((i) => i.key === "forms");
  assert.equal(forms?.done, false);
  assert.equal(forms?.detail, "No live form for Teen Volunteer.");
});
