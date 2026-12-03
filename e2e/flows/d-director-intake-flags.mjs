import { E2E, goto, login, completeForm, pageProblem, sql, campId, uniq, tap } from "../lib.mjs";
export const title = "Director: Home, Current Intake, flagged answer, Mark reviewed";

export default async function (flow) {
  const cid = campId();
  const periodId = sql(`select id from public.registration_periods where camp_id='${cid}' and audience='new_family'`);
  const opts = JSON.parse(sql(`select ff.options::text from public.form_fields ff join public.form_definitions fd on fd.id=ff.form_id where fd.period_id='${periodId}' and fd.published_at is not null and ff.field_key='photo_release_consent'`));
  const val = (o) => (typeof o === "string" ? o : o.value);
  const tripValue = val(opts[opts.length - 1]);
  flow.note(`photo_release_consent options: ${opts.map((o) => val(o).slice(0, 40)).join(" | ")}`);

  // 1. Form builder: set photo_release_consent to "Flag for review" on its last option, publish.
  const ed = await login(flow, "director", "desktop");
  const res = await goto(ed, `/admin/forms/${periodId}`);
  flow.check(res?.status() === 200, `form editor loads (${res?.status()})`);
  const p = await pageProblem(ed); if (p) flow.fail(`editor: ${p}`);
  const row = ed.locator("div.rounded-2xl", { has: ed.locator("p.font-mono", { hasText: /^photo_release_consent/ }) }).last();
  await row.getByRole("button", { name: "Expand" }).click();
  const flagBox = row.locator("label:has-text('Flag for review') input[type=checkbox]");
  if (!(await flagBox.isChecked())) await flagBox.check();
  const optBoxes = row.locator("p:has-text('Flag when the answer is') + div input[type=checkbox]");
  flow.note(`flag option checkboxes: ${await optBoxes.count()}`);
  for (let i = 0; i < (await optBoxes.count()) - 1; i++) await optBoxes.nth(i).uncheck();
  await optBoxes.last().check();
  await row.getByPlaceholder("e.g. Prescription medication").fill("Declined photo release");
  await flow.shot(ed, "builder-flag-set");
  const before = sql(`select max(version) from public.form_definitions where period_id='${periodId}'`);
  await ed.getByRole("button", { name: /Save & publish new version|Publish/ }).first().click();
  await ed.waitForTimeout(4000);
  await flow.shot(ed, "builder-published");
  const after = sql(`select max(version) || ':' || (select count(*) from public.form_definitions where period_id='${periodId}' and published_at is not null) from public.form_definitions where period_id='${periodId}'`);
  flow.check(Number(after.split(":")[0]) > Number(before), `publish created a new version (${before} -> ${after})`);
  const rule = sql(`select coalesce(ff.flag_when::text,'null') from public.form_fields ff join public.form_definitions fd on fd.id=ff.form_id where fd.period_id='${periodId}' and fd.published_at is not null and ff.field_key='photo_release_consent'`);
  flow.check(rule !== "null" && rule.length > 0, `live form has the flag rule (${rule})`);
  await ed.context().close();

  // 2. Family submits an answer that trips it.
  const fam = await flow.page("phone");
  const tag = uniq("fl");
  const person = { first: "Fran", last: `Flagged${tag}`, email: `${tag}@example.test`, birth: "1982-01-01" };
  await goto(fam, `/register/new_family?camp=${E2E.campSlug}`);
  const done = await completeForm(fam, flow, { photo_release_consent: tripValue }, { person, campers: 1, camperFirst: "Flag" }, { shotEvery: false });
  flow.check(done.status === 200, `flag-tripping submission accepted (${done.status} ${JSON.stringify(done.body).slice(0, 200)})`);
  await fam.context().close();
  const flags = sql(`select count(*) from public.form_submissions where camp_id='${cid}' and answers->>'guardian_last_name'='${person.last}' and flags is not null and jsonb_array_length(flags) > 0`).trim();
  flow.check(flags === "1", `submission stored with a raised flag (${flags})`);

  // 3. Director Home + Current Intake at both widths.
  for (const vp of ["phone", "desktop"]) {
    const page = await login(flow, "director", vp);
    let r = await goto(page, "/admin");
    flow.check(r?.status() === 200, `[${vp}] Director home loads (${r?.status()})`);
    const hp = await pageProblem(page); if (hp) flow.fail(`[${vp}] home: ${hp}`);
    await flow.shot(page, "home");
    const homeText = await page.locator("main").innerText().catch(() => "");
    flow.check(/flag/i.test(homeText), `[${vp}] Home mentions flagged answers`);
    r = await goto(page, "/admin/intake");
    flow.check(r?.status() === 200, `[${vp}] Current intake loads (${r?.status()})`);
    await flow.shot(page, "intake");
    const fbtn = page.getByRole("button", { name: /Flagged only/ });
    if (await fbtn.count()) {
      await fbtn.click();
      await page.waitForTimeout(500);
      await flow.shot(page, "intake-flagged");
      const rowsShown = await page.getByText(person.last).count();
      flow.check(rowsShown > 0, `[${vp}] Flagged filter shows the flagged family`);
      if (vp === "desktop") {
        const openable = await page.locator(`a:has-text("${person.last}"), button:has-text("${person.last}")`).count();
        if (!openable) flow.warn(`no way to open a submission from Current Intake (family name is plain text, no detail link)`);
        const mr = page.getByRole("button", { name: "Mark reviewed" }).first();
        flow.check((await mr.count()) > 0, `Mark reviewed button present`);
        await mr.click();
        await page.waitForTimeout(2500);
        await flow.shot(page, "after-mark-reviewed");
        const reviewed = sql(`select count(*) from public.form_submissions where answers->>'guardian_last_name'='${person.last}' and flags_reviewed_at is not null`).trim();
        flow.check(reviewed === "1", `DB records the review (${reviewed})`);
      }
    } else flow.fail(`[${vp}] no "Flagged only" button on Current Intake`);
    await page.context().close();
  }
}
