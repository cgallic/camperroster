import { test } from "node:test";
import assert from "node:assert/strict";
import {
  AUTOMATIC_MESSAGES,
  AUTOMATIC_MESSAGE_SWITCHES,
  isAutomaticMessageOn,
  loadAutomaticMessageSettings,
  normalizeAutomaticMessageSettings,
  withAutomaticMessage,
} from "./automatic-messages.ts";
import { STANDARD_TEMPLATES } from "./email.ts";

test("every message is on until a camp switches it off", () => {
  for (const key of AUTOMATIC_MESSAGE_SWITCHES) {
    assert.equal(isAutomaticMessageOn({}, key), true);
    assert.equal(isAutomaticMessageOn(null, key), true);
  }
  assert.equal(isAutomaticMessageOn({ balance_reminder: false }, "balance_reminder"), false);
  assert.equal(isAutomaticMessageOn({ balance_reminder: false }, "documents_reminder"), true);
  // Only a real false turns a message off.
  assert.equal(isAutomaticMessageOn({ balance_reminder: "false" }, "balance_reminder"), true);
});

test("unknown keys and non-boolean values are dropped", () => {
  assert.deepEqual(normalizeAutomaticMessageSettings({ nope: false, form_confirmation: false, balance_reminder: 1 }), {
    form_confirmation: false,
  });
  assert.deepEqual(normalizeAutomaticMessageSettings([false]), {});
  assert.deepEqual(withAutomaticMessage({ form_confirmation: false }, "balance_reminder", false), {
    form_confirmation: false,
    balance_reminder: false,
  });
});

test("a database without the column reads as everything on", async () => {
  const failing = {
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: { message: "column does not exist" } }) }) }) }),
  };
  assert.deepEqual(await loadAutomaticMessageSettings(failing, "camp"), {});
  const throwing = { from: () => { throw new Error("boom"); } };
  assert.deepEqual(await loadAutomaticMessageSettings(throwing, "camp"), {});
});

test("every editable message points at a template the app ships, and every switch is listed", () => {
  const codes = new Set(STANDARD_TEMPLATES.map((t) => t.code));
  for (const m of AUTOMATIC_MESSAGES) {
    if (m.templateCode) assert.ok(codes.has(m.templateCode), `${m.id} -> ${m.templateCode}`);
    else assert.ok(m.textSource, `${m.id} needs a template or a text source`);
  }
  const listed = new Set(AUTOMATIC_MESSAGES.map((m) => m.switchKey).filter(Boolean));
  for (const key of AUTOMATIC_MESSAGE_SWITCHES) assert.ok(listed.has(key), key);
});
