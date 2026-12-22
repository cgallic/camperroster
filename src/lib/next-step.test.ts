import assert from "node:assert/strict";
import test from "node:test";

import { orderSetupSteps, pickNextStep, shareablePath } from "./next-step.ts";
import { buildActionItems, type SetupItem } from "./setup-status.ts";

function setup(open: string[], all = ["camp_details", "season", "forms", "registration_on", "pricing", "family_discounts", "cabins", "payments", "staff", "meeting"]): SetupItem[] {
  return all.map((key) => ({ key: key as SetupItem["key"], label: key, done: !open.includes(key), detail: `detail ${key}`, href: `/fix/${key}` }));
}

test("people waiting come before setup", () => {
  const step = pickNextStep({ actionItems: buildActionItems({ registrations: 3, documents: 1 }), setupItems: setup(["cabins"]) });
  assert.equal(step.kind, "action");
  assert.equal(step.title, "3 new camper registrations to review");
  assert.equal(step.href, "/admin/intake");
  assert.equal(step.cta, "Review registrations");
});

test("unaccepted invites and the waitlist are not a next step", () => {
  const step = pickNextStep({ actionItems: buildActionItems({ invitations: 1, waitlist: 4 }), setupItems: setup(["meeting"]) });
  assert.equal(step.kind, "setup");
  assert.equal(step.title, "Schedule the volunteer meeting");
});

test("a new camp is walked through setup in a sensible order", () => {
  const all = setup(["camp_details", "season", "forms", "registration_on", "pricing", "cabins", "staff", "meeting"]);
  assert.equal(pickNextStep({ actionItems: [], setupItems: all }).title, "Fill in your camp details");
  assert.equal(pickNextStep({ actionItems: [], setupItems: setup(["forms", "registration_on", "pricing", "cabins"]) }).title, "Set your camp price");
  assert.equal(pickNextStep({ actionItems: [], setupItems: setup(["forms", "registration_on"]) }).href, "/fix/forms");
});

test("online payments are connected by support, so they are never the director's next step", () => {
  const step = pickNextStep({ actionItems: [], setupItems: setup(["payments"]), shareUrl: "https://camperroster.com/register/new_family?camp=x" });
  assert.equal(step.kind, "share");
  assert.equal(step.shareUrl, "https://camperroster.com/register/new_family?camp=x");
});

test("Camp Hope today: family discounts are the next step", () => {
  const step = pickNextStep({ actionItems: buildActionItems({ invitations: 1 }), setupItems: setup(["camp_details", "family_discounts", "payments", "meeting"]) });
  assert.equal(step.title, "Fill in your camp details");
  const later = pickNextStep({ actionItems: [], setupItems: setup(["family_discounts", "payments", "meeting"]) });
  assert.equal(later.title, "Enter your family discounts");
  assert.equal(later.detail, "detail family_discounts");
});

test("registrars with nothing waiting see a clear message", () => {
  const step = pickNextStep({ actionItems: [], setupItems: null });
  assert.equal(step.kind, "clear");
  assert.equal(step.href, null);
});

test("checklist items added later slot in after staff, before the optional ones", () => {
  const items = setup(["meeting", "import_roster"], ["meeting", "import_roster", "camp_details"]);
  assert.deepEqual(orderSetupSteps(items).map((i) => i.key), ["camp_details", "import_roster", "meeting"]);
  assert.equal(pickNextStep({ actionItems: [], setupItems: items }).title, "import_roster");
});

test("the shared link is a public new-family form, never a private-link one", () => {
  const row = (audience: string, reason: string, accepting = true) => ({ audience, status: { accepting, reason }, publicPath: `/register/${audience}` });
  assert.equal(shareablePath([row("teen_volunteer", "accepting"), row("new_family", "accepting")]), "/register/new_family");
  assert.equal(shareablePath([row("new_family", "private_link"), row("returning_family", "accepting")]), "/register/returning_family");
  assert.equal(shareablePath([row("new_family", "closed", false)]), null);
});
test("the next step names its action item so the page can leave it out of the list", () => {
  const step = pickNextStep({ actionItems: buildActionItems({ held: 2, mail: 1 }), setupItems: null });
  assert.equal(step.actionKey, "held");
});
