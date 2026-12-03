import assert from "node:assert/strict";
import test from "node:test";

import { formVersionStatus } from "./form-version-status.ts";

test("nothing published says families can't see it", () => {
  const s = formVersionStatus(null, null);
  assert.equal(s.tone, "none");
  assert.match(s.headline, /can't see/);
  assert.match(formVersionStatus(null, { version: 1, isDraft: true }).detail, /editing draft 1/);
});

test("a draft ahead of live names both numbers", () => {
  const s = formVersionStatus({ version: 2 }, { version: 3, isDraft: true });
  assert.equal(s.tone, "draft");
  assert.equal(s.headline, "Families see version 2. You are editing draft 3, not live until you Publish.");
});

test("editing the live version says the next save is a draft", () => {
  const s = formVersionStatus({ version: 2 }, { version: 2, isDraft: false });
  assert.equal(s.tone, "live");
  assert.match(s.detail, /draft 3, not live until you Publish/);
  assert.match(formVersionStatus({ version: 2 }, { version: 2, isDraft: false }, true).detail, /unsaved/);
});

test("no em-dashes in banner copy", () => {
  for (const s of [
    formVersionStatus(null, null, true),
    formVersionStatus({ version: 1 }, { version: 2, isDraft: true }, true),
    formVersionStatus({ version: 1 }, { version: 1, isDraft: false }, true),
  ]) {
    assert.ok(!/—/.test(s.headline + s.detail));
  }
});
