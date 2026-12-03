import { test } from "node:test";
import assert from "node:assert/strict";
import { previewMessage } from "./message-previews.ts";
import { TEMPLATE_SPECS } from "./message-templates.ts";

const ctx = { campName: "Camp Hope", contactEmail: "office@camp.example" };

test("every editable message previews with example people, standard and starter wording alike", () => {
  for (const spec of TEMPLATE_SPECS) {
    const standard = previewMessage(spec.code, null, ctx);
    assert.ok(standard, spec.code);
    assert.match(standard.subject, /Camp Hope|confirmed|Jordan/, spec.code);
    if (spec.starter) {
      const starter = previewMessage(spec.code, spec.starter, ctx);
      assert.ok(starter, spec.code);
      assert.deepEqual(starter.unfilled, [], spec.code);
      assert.doesNotMatch(starter.body, /\{\{/, spec.code);
    }
  }
  // The acceptance letters carry the steps each camp must write in.
  assert.deepEqual(previewMessage("volunteer_accepted_adult", null, ctx)?.unfilled, ["requirements_list"]);
  assert.equal(previewMessage("nope", null, ctx), null);
});

test("a preview flags placeholders the message cannot fill", () => {
  const p = previewMessage("payment_receipt", { subject: "Thanks", body: "Dear {{guardian_name}}" }, ctx);
  assert.deepEqual(p?.unfilled, ["guardian_name"]);
  // The balance block is still added for the reader.
  assert.match(p?.body ?? "", /Remaining balance: \$150\.00/);
});
