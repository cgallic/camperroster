import { E2E, goto, login, pageProblem, sql, campId } from "../lib.mjs";
export const title = "Form builder: edit, preview, publish a new version";
export default async function (flow) {
  const cid = campId();
  const periodId = sql(`select id from public.registration_periods where camp_id='${cid}' and audience='returning_adult'`);
  const page = await login(flow, "director", "desktop");
  await goto(page, "/admin/forms");
  await flow.shot(page, "forms-list");
  const res = await goto(page, `/admin/forms/${periodId}`);
  flow.check(res?.status() === 200, `editor loads (${res?.status()})`);
  const p = await pageProblem(page); if (p) flow.fail(p);
  await flow.shot(page, "editor");
  const before = sql(`select max(version) from public.form_definitions where period_id='${periodId}'`);
  const row = page.locator("div.rounded-2xl", { has: page.locator("p.font-mono", { hasText: /^special_comments_or_requests/ }) }).last();
  await row.getByRole("button", { name: "Expand" }).click();
  const newLabel = `Special comments or requests (edited ${Date.now().toString(36)})`;
  await row.locator("label:has-text('Label') + input").fill(newLabel);
  // Preview opens a new tab after saving a draft
  const [popup] = await Promise.all([page.context().waitForEvent("page", { timeout: 20000 }).catch(() => null), page.locator("button:visible", { hasText: /Save draft & preview|Preview/ }).first().click()]);
  if (popup) {
    popup.__vp = "desktop";
    await popup.waitForLoadState("domcontentloaded");
    await popup.waitForTimeout(1500);
    await flow.shot(popup, "preview-tab");
    const ptxt = await popup.locator("body").textContent();
    flow.check(ptxt.includes(newLabel), `preview shows the unpublished edit`);
    await popup.close();
  } else flow.fail(`preview did not open a tab`);
  const draft = sql(`select count(*) from public.form_definitions where period_id='${periodId}' and published_at is null and version > ${before}`);
  flow.check(draft === "1", `draft version saved (${draft})`);
  // Public form still shows old wording until publish
  const pub = await flow.page("desktop");
  await goto(pub, `/register/returning_adult?camp=${E2E.campSlug}`);
  flow.check(!(await pub.locator("body").textContent()).includes(newLabel), `public form unchanged before publish`);
  await page.getByRole("button", { name: /Save & publish new version|Publish/ }).first().click();
  await page.waitForTimeout(3000);
  await flow.shot(page, "after-publish");
  const after = sql(`select max(version) || ':' || (select version from public.form_definitions where period_id='${periodId}' and published_at is not null) from public.form_definitions where period_id='${periodId}'`);
  flow.check(after.split(":")[0] === after.split(":")[1] && Number(after.split(":")[0]) > Number(before), `newest version is live (${before} -> ${after})`);
  // public form now has new label; but a family midway keeps its saved progress keyed to the old version
  await pub.reload();
  await pub.waitForTimeout(800);
  flow.check((await pub.locator("body").textContent()).includes(newLabel), `public form shows the new version`);
  await pub.context().close();
  await page.context().close();
}
