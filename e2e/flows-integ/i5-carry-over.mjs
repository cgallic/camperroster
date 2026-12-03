import { E2E, goto, pageProblem, sql, campId, completeForm } from "../lib.mjs";
import { CARRY } from "../seed-integ.mjs";
export const title = "INTEG: returning family keeps last year's insurance card on /docs/[token]";
export default async function (flow) {
  const cid = campId();
  // A re-run starts from last year's card only: drop this season's copy kept by an earlier run.
  sql(`delete from public.document_records where camp_id='${cid}' and carried_over_from is not null and camper_id in (select id from public.campers where camp_id='${cid}' and legal_last_name='${CARRY.last}')`);
  const pg = await flow.page("desktop");
  await goto(pg, `/register/returning_family?camp=${E2E.campSlug}`);
  const r = await completeForm(pg, flow, { camper_first_name__1: CARRY.first, camper_last_name__1: CARRY.last, camper_birth_date__1: CARRY.birth, camper_gender__1: "Male", camper_grade__1: "4th" },
    { person: { first: CARRY.parentFirst, last: CARRY.parentLast, email: CARRY.email, birth: "1979-01-01" }, campers: 1 }, { shotEvery: false });
  flow.check(r.status === 200, `returning family submitted (${r.status})`);
  await pg.context().close();
  const campers = sql(`select count(*) from public.campers where camp_id='${cid}' and legal_last_name='${CARRY.last}'`);
  flow.check(campers === "1", `returning camper matched to the existing record, not duplicated (${campers})`);
  const link = r.body?.upload_links?.[0]?.path;
  if (!link) return flow.fail(`no upload link in response`);
  for (const vp of ["phone", "desktop"]) {
    const page = await flow.page(vp);
    await goto(page, link);
    const p = await pageProblem(page); if (p) flow.fail(p);
    await flow.shot(page, "docs-before");
    const keep = page.getByRole("button", { name: /Still valid, keep it/ });
    flow.check((await keep.count()) > 0, `[${vp}] "Still valid, keep it" offered for last year's insurance card`);
    if (vp === "desktop" && (await keep.count())) {
      await keep.first().click();
      const q = `select count(*) from public.document_records dr join public.seasons s on s.id=dr.season_id where dr.camp_id='${cid}' and s.is_active and dr.carried_over_from is not null`;
      let rec = "0";
      for (let i = 0; i < 20 && rec === "0"; i++) { await page.waitForTimeout(1000); rec = sql(q); }
      await page.waitForTimeout(1000);
      await flow.shot(page, "docs-after-keep");
      flow.check(Number(rec) >= 1, `this season's record created with carried_over_from (${rec})`);
      const t = await page.locator("body").innerText();
      flow.note(`after keep: ${t.replace(/\s+/g, " ").match(/.{0,80}(Carried over|kept|on file).{0,80}/i)?.[0] ?? "(no label found)"}`);
    }
    await page.context().close();
  }
  // Staff side label
  flow.note(`staff label check is in i7 crawl (/admin/documents)`);
}
