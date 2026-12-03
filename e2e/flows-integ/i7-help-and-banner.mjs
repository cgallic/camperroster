import { goto, login, pageProblem, sql, campId } from "../lib.mjs";
export const title = "INTEG: /admin/help and form builder 'Families see version N' banner; documents page";
export default async function (flow) {
  const cid = campId();
  for (const [who, vp] of [["director", "desktop"], ["registrar", "phone"]]) {
    const page = await login(flow, who, vp);
    const res = await goto(page, "/admin/help");
    flow.check(res?.status() === 200, `[${who}/${vp}] /admin/help loads (${res?.status()})`);
    const p = await pageProblem(page); if (p) flow.fail(p);
    await flow.shot(page, `help-${who}`);
    const nav = await page.locator("header").first().innerText();
    flow.note(`[${who}] header has Help link: ${/Help/.test(nav)}`);
    await page.context().close();
  }
  const page = await login(flow, "director", "desktop");
  const periodId = sql(`select id from public.registration_periods where camp_id='${cid}' and audience='new_adult'`);
  const live = sql(`select version from public.form_definitions where period_id='${periodId}' and published_at is not null`);
  await goto(page, `/admin/forms/${periodId}`);
  await flow.shot(page, "builder-banner");
  const t = await page.locator("main").innerText();
  flow.check(t.includes(`Families see version ${live}`), `banner says "Families see version ${live}"`);
  // Make an edit and save a draft: banner should name the draft
  const row = page.locator("div.rounded-2xl", { has: page.locator("p.font-mono", { hasText: /^special_comments_or_requests/ }) }).last();
  await row.getByRole("button", { name: "Expand" }).click();
  await row.locator("label:has-text('Label') + input").fill("Special comments (draft edit)");
  await page.waitForTimeout(300);
  const unsaved = await page.locator("main").innerText();
  flow.note(`banner while unsaved: ${unsaved.match(/Families see version[^\n]*\n?[^\n]*/)?.[0] ?? "none"}`);
  await page.locator("button:visible", { hasText: /^Save draft$/ }).first().click();
  await page.waitForTimeout(2500);
  await flow.shot(page, "builder-banner-draft");
  const t2 = await page.locator("main").innerText();
  flow.check(new RegExp(`Families see version ${live}\\. You are editing draft ${Number(live) + 1}`).test(t2), `banner after saving a draft names draft ${Number(live) + 1}`);
  await goto(page, "/admin/documents");
  await flow.shot(page, "documents");
  const dp = await pageProblem(page); if (dp) flow.fail(`documents: ${dp}`);
  const dt = await page.locator("main").innerText();
  flow.note(`documents page mentions carried over: ${/Carried over/i.test(dt)}`);
  await page.context().close();
}
