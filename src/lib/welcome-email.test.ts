import { test } from "node:test";
import assert from "node:assert/strict";
import { welcomeEmail } from "./welcome-email.ts";

test("welcome email greets by first name and links the camp's own page", () => {
  const { subject, body } = welcomeEmail({ directorName: "Justin Anderson", campName: "Camp Hope", slug: "camphope" });
  assert.match(subject, /Camp Hope is set up/);
  assert.match(body, /^Hi Justin,/);
  assert.match(body, /https:\/\/camperroster\.com\/c\/camphope/);
  assert.match(body, /https:\/\/camperroster\.com\/help/);
  assert.ok(!/—/.test(body));
});
