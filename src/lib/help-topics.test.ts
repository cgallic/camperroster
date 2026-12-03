import assert from "node:assert/strict";
import test from "node:test";

import { HELP_TOPICS, helpVideoUrl } from "./help-topics.ts";

test("every topic Justin asked for is covered once", () => {
  const ids = HELP_TOPICS.map((t) => t.id);
  assert.deepEqual(ids, ["registration", "intake", "forms", "cabins", "documents", "reports", "automatic-messages", "feedback"]);
  assert.equal(new Set(ids).size, ids.length);
});

test("each topic is short, links to a staff screen, and has no em-dashes", () => {
  for (const topic of HELP_TOPICS) {
    assert.ok(topic.steps.length >= 3 && topic.steps.length <= 7, topic.id);
    assert.ok(topic.links.length >= 1, topic.id);
    for (const link of topic.links) assert.match(link.href, /^\/admin(\/|$)/, topic.id);
    const text = [topic.title, topic.summary, topic.note ?? "", ...topic.steps].join(" ");
    assert.ok(!/—/.test(text), `${topic.id} has an em-dash`);
  }
});

test("the forms topic explains published vs draft", () => {
  const forms = HELP_TOPICS.find((t) => t.id === "forms");
  assert.match(forms?.note ?? "", /published version is what families fill out/);
});

test("video links render only when set to https", () => {
  assert.equal(helpVideoUrl({ videoUrl: null }), null);
  assert.equal(helpVideoUrl({ videoUrl: "  " }), null);
  assert.equal(helpVideoUrl({ videoUrl: "http://x.org/v" }), null);
  assert.equal(helpVideoUrl({ videoUrl: "https://www.loom.com/share/abc" }), "https://www.loom.com/share/abc");
});
