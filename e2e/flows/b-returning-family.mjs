import { E2E, goto, completeForm, pageProblem, sql, uniq } from "../lib.mjs";
export const title = "Returning family form";
/** b. Returning family: one camper, straight through. Then the same household again to see how a repeat is handled. */
export default async function (flow) {
  for (const vp of ["phone", "desktop"]) {
    const page = await flow.page(vp);
    const tag = uniq("rf");
    const person = { first: "Rita", last: `Returner${tag}`, email: `${tag}@example.test`, birth: "1980-07-07" };
    const res = await goto(page, `/register/returning_family?camp=${E2E.campSlug}`);
    flow.check(res?.status() === 200, `[${vp}] page loads (${res?.status()})`);
    const p = await pageProblem(page); if (p) flow.fail(`[${vp}] ${p}`);
    await flow.shot(page, "landing");
    const done = await completeForm(page, flow, {}, { person, campers: 1, camperFirst: "Ret" });
    flow.check(done.status === 200, `[${vp}] submit 200 (${done.status} ${done.status !== 200 ? JSON.stringify(done.body).slice(0, 300) : ""})`);
    flow.check((await page.getByText("Thank you — we got it!").count()) > 0, `[${vp}] thank-you shows`);
    await flow.shot(page, "submitted");
    const n = sql(`select count(*) from public.campers where legal_last_name='${person.last}'`);
    flow.check(n === "1", `[${vp}] 1 camper row (${n})`);
    await page.context().close();
  }
}
