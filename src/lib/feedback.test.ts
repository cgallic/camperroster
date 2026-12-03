import { test } from "node:test";
import assert from "node:assert/strict";
import { feedbackSummary, FEEDBACK_MAX_LENGTH, pagePath, parseFeedback } from "./feedback.ts";

test("feedback needs a message and is trimmed", () => {
  assert.equal(parseFeedback({ message: "   " }).ok, false);
  assert.equal(parseFeedback(null).ok, false);
  assert.equal(parseFeedback({ message: "x".repeat(FEEDBACK_MAX_LENGTH + 1) }).ok, false);
  const parsed = parseFeedback({ message: "  The roster is blank  ", pageUrl: "/counselor", userAgent: "UA" });
  assert.deepEqual(parsed, { ok: true, data: { message: "The roster is blank", pageUrl: "/counselor", userAgent: "UA" } });
});

test("only the page path is kept, never the query string", () => {
  assert.equal(pagePath("https://camperroster.com/admin/intake?token=secret#x"), "/admin/intake");
  assert.equal(pagePath("/admin/finance?family=Smith"), "/admin/finance");
  assert.equal(pagePath(""), null);
  assert.equal(pagePath(42), null);
});

test("the alert says who, where and what", () => {
  const line = feedbackSummary({ campName: "Camp Hope", email: "a@b.org", role: "registrar", pageUrl: "/admin", message: "Add a column" });
  assert.equal(line, "Feedback from a@b.org (registrar) at Camp Hope on /admin: Add a column");
  const long = feedbackSummary({ campName: "C", email: null, role: "staff", pageUrl: null, message: "y".repeat(400) });
  assert.ok(long.endsWith("..."));
  assert.ok(long.startsWith("Feedback from staff at C: "));
});
