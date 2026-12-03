import { E2E, BASE, goto, sql, campId, completeForm, uniq } from "../lib.mjs";
export const title = "FIX: waitlisted family's receipt and thank-you page; greeting by name; Back to camp home";
export default async function (flow) {
  const cid = campId();
  const cabin = `select id from public.cabins where camp_id='${cid}' and name='Grade 5 Female'`;
  const cap = sql(`select capacity from public.cabins where id=(${cabin})`);
  // No bed anywhere for a 5th-grade girl during this test.
  sql(`update public.cabins set capacity = 0 where id=(${cabin})`);
  try {
    for (const vp of ["phone", "desktop"]) {
      const page = await flow.page(vp);
      const tag = uniq("wl");
      const email = `${tag}@example.test`;
      await goto(page, `/register/new_family?camp=${E2E.campSlug}`);
      const r = await completeForm(page, flow, { camper_gender__1: "Female", camper_grade__1: "5th" }, { person: { first: "Wren", last: `Wait${tag}`, email, birth: "1981-01-01" }, campers: 1, camperFirst: "Willa" }, { shotEvery: false });
      flow.check(r.status === 200, `[${vp}] family submitted (${r.status})`);
      flow.check(r.body?.everyone_waitlisted === true, `[${vp}] response says everyone is waitlisted`);
      await page.waitForTimeout(800);
      await flow.shot(page, "thank-you-waitlisted");
      const t = await page.locator("body").innerText();
      flow.check(/Willa\d* is on the waitlist/.test(t), `[${vp}] thank-you page says the camper is on the waitlist`);
      flow.check(!/Tuition for 1 camper/.test(t), `[${vp}] thank-you page does not ask for tuition`);
      const back = await page.getByRole("link", { name: "Back to camp home" }).getAttribute("href");
      flow.check(back === `/c/${E2E.campSlug}`, `[${vp}] "Back to camp home" goes to the camp page (${back})`);
      await page.context().close();
      const receipt = sql(`select body from public.outgoing_messages where camp_id='${cid}' and recipients::text ilike '%${email}%' and source_view='form_submission' and audience_label='Form confirmation' order by created_at desc limit 1`);
      flow.note(`[${vp}] receipt: ${receipt.replace(/\s+/g, " ").slice(0, 400)}`);
      flow.check(/^Hello Wren,/.test(receipt), `[${vp}] receipt greets the guardian by first name`);
      flow.check(/Willa\d* is on the waitlist/.test(receipt) && /don't need to pay anything yet/.test(receipt), `[${vp}] receipt says waitlisted and nothing due yet`);
      flow.check(!/Tuition due/.test(receipt), `[${vp}] receipt has no "Tuition due" line`);
    }
  } finally {
    sql(`update public.cabins set capacity = ${Number(cap) || 1} where id=(${cabin})`);
  }
}
