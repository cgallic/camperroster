import { E2E, goto, login, pageProblem, sql, campId, completeForm, uniq } from "../lib.mjs";
export const title = "INTEG: document 'required when' waives a document for a non-matching camper";
export default async function (flow) {
  const cid = campId();
  const page = await login(flow, "director", "desktop");
  const res = await goto(page, "/admin/documents/types");
  flow.check(res?.status() === 200, `/admin/documents/types loads (${res?.status()})`);
  const p = await pageProblem(page); if (p) flow.fail(p);
  await flow.shot(page, "types");
  // Photo release document: required only when photo_release_consent is "Yes, I consent".
  const card = page.locator("div").filter({ has: page.getByText("Photo release", { exact: true }) }).filter({ has: page.locator("button") }).last();
  const btns = await card.locator("button").allInnerTexts();
  flow.note(`photo release card buttons: ${btns.join(" | ")}`);
  await card.getByRole("button").filter({ hasText: /Change|condition|Only when|Required when|Edit/i }).first().click();
  await page.waitForTimeout(400);
  const panel = page.locator("div").filter({ has: page.getByText("Photo release", { exact: true }) }).filter({ has: page.locator("select") }).last();
  await panel.locator("select").first().selectOption("when");
  await page.waitForTimeout(300);
  const qsel = panel.locator("select").nth(1);
  const opts = await qsel.locator("option").evaluateAll((os) => os.map((o) => ({ v: o.value, t: o.textContent })));
  const q = opts.find((o) => /photo_release_consent|Photo Release Consent/i.test(o.v + o.t));
  flow.check(!!q, `"Photo Release Consent" offered as a condition (${opts.length} questions)`);
  if (!q) return;
  await qsel.selectOption(q.v);
  await page.waitForTimeout(400);
  await flow.shot(page, "condition-question");
  flow.note(`condition labels: ${(await panel.locator("label").allInnerTexts()).join(" | ")}`);
  await panel.locator("label", { hasText: /^I consent to/ }).locator("input").check();
  await flow.shot(page, "condition-draft");
  await panel.getByRole("button", { name: /^Save/ }).first().click();
  await page.waitForTimeout(2000);
  await flow.shot(page, "condition-saved");
  const rw = sql(`select coalesce(required_when::text,'null') from public.document_types where camp_id='${cid}' and code='camper_photo_release'`);
  flow.check(rw !== "null", `required_when saved (${rw})`);
  await page.context().close();
  // Two families: one consents (owes it), one declines (waived).
  const links = {};
  for (const [label, answer] of [["yes", "Yes, I consent"], ["no", "No, I do not consent"]]) {
    const pg = await flow.page("desktop");
    const tag = uniq("rw");
    await goto(pg, `/register/returning_family?camp=${E2E.campSlug}`);
    const r = await completeForm(pg, flow, { photo_release_consent: answer }, { person: { first: "Rhea", last: `Req${label}${tag}`, email: `${tag}@example.test`, birth: "1980-01-01" }, campers: 1, camperFirst: "Req" }, { shotEvery: false });
    flow.check(r.status === 200, `family (${label}) submitted (${r.status})`);
    links[label] = r.body?.upload_links?.[0]?.path ?? null;
    await pg.context().close();
  }
  for (const label of ["yes", "no"]) {
    if (!links[label]) { flow.fail(`no upload link returned for ${label}`); continue; }
    const pg = await flow.page("phone");
    await goto(pg, links[label]);
    await flow.shot(pg, `docs-${label}`);
    const t = await pg.locator("main, body").first().innerText();
    const lists = /Photo release/i.test(t);
    if (label === "yes") flow.check(lists, `consenting camper's /docs page asks for Photo release`);
    else {
      const flat = t.replace(/\s+/g, " ");
      flow.check(!lists || /Photo release Not needed/i.test(flat), `declining camper's /docs page shows Photo release as "Not needed"`);
      flow.check(!/Photo release\s*\(optional\)\s*MISSING/i.test(flat), `no "MISSING" badge on the waived Photo release`);
      flow.check(!/MISSING This one is signed or handled/i.test(flat), `office-handled documents no longer say MISSING`);
    }
    await pg.context().close();
  }
  // reset
  sql(`update public.document_types set required_when = null where camp_id='${cid}' and code='camper_photo_release'`);
}
