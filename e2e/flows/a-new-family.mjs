import { BASE, E2E, goto, completeForm, fillVisibleStep, pageProblem, sql, campId, uniq } from "../lib.mjs";

/** a. New family, 2 campers, multi-page; Save and continue, reload mid-way, submit. */
export default async function (flow) {
  for (const vp of ["phone", "desktop"]) {
    const page = await flow.page(vp);
    const tag = uniq("nf");
    const person = { first: "Nina", last: `Newfam${tag}`, email: `${tag}@example.test`, birth: "1984-02-03" };
    const res = await goto(page, `/register/new_family?camp=${E2E.campSlug}`);
    flow.check(res?.status() === 200, `[${vp}] /register/new_family loads (${res?.status()})`);
    const problem = await pageProblem(page);
    if (problem) flow.fail(`[${vp}] page problem: ${problem}`);
    await flow.shot(page, "landing");
    const hasSteps = await page.locator("form h2[aria-live]").count();
    flow.check(hasSteps > 0, `[${vp}] form is multi-step`);
    if (!hasSteps) continue;
    const firstTitle = await page.locator("form h2[aria-live]").textContent();
    // Fill step 1 and the camper step, then reload before the rest.
    const part = await completeForm(page, flow, {}, { person, campers: 2, camperFirst: "Kid" }, { reloadAtStep: 1 });
    const beforeReload = (await page.locator("form h2[aria-live]").textContent())?.trim();
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(800);
    const afterReload = (await page.locator("form h2[aria-live]").textContent())?.trim();
    const welcome = await page.getByText("Welcome back. We kept your answers").count();
    await flow.shot(page, "after-reload");
    flow.check(welcome > 0, `[${vp}] reload shows "Welcome back" restore banner`);
    flow.check(afterReload === beforeReload, `[${vp}] reload keeps the step (${beforeReload} -> ${afterReload})`);
    // go back to step 1 and check a value survived
    const back = page.getByRole("button", { name: "Back" });
    if (await back.count()) {
      await back.click();
      if ((await page.locator("form h2[aria-live]").textContent())?.trim() !== firstTitle?.trim()) await back.click().catch(() => {});
      const ln = await page.locator("#guardian_last_name").inputValue().catch(() => "");
      flow.check(ln === person.last, `[${vp}] guardian last name kept after reload ("${ln}")`);
      await page.locator("#guardian_last_name").fill(person.last);
    }
    const camper2 = await page.locator("#camper_first_name__2").inputValue().catch(() => null);
    flow.check(camper2 === "Kid2", `[${vp}] second camper's name kept after reload ("${camper2}")`);
    const done = await completeForm(page, flow, {}, { person, campers: 2, camperFirst: "Kid" });
    flow.note(`[${vp}] steps: ${[...part.titles, ...done.titles].join(" > ")}`);
    flow.check(done.status === 200, `[${vp}] submit returns 200 (${done.status} ${done.status !== 200 ? JSON.stringify(done.body).slice(0, 300) : ""})`);
    const thanks = await page.getByText("Thank you — we got it!").count();
    flow.check(thanks > 0, `[${vp}] thank-you screen shows`);
    await flow.shot(page, "submitted");
    if (done.body?.billing) flow.note(`[${vp}] billing: ${JSON.stringify(done.body.billing).slice(0, 200)}`);
    const rows = sql(`select count(*) from public.campers c join public.families f on f.id=c.family_id where f.camp_id='${campId()}' and c.legal_last_name='${person.last}'`);
    flow.check(rows === "2", `[${vp}] DB has 2 campers for the new household (${rows})`);
    const regs = sql(`select string_agg(r.status,',') from public.registrations r join public.campers c on c.id=r.camper_id where c.legal_last_name='${person.last}'`);
    flow.note(`[${vp}] registration statuses: ${regs}`);
    await page.context().close();
  }
}
