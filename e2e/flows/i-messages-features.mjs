import { E2E, goto, login, pageProblem, sql, campId, completeForm, uniq } from "../lib.mjs";
export const title = "Settings: automatic messages switch respected; feature switches hide nav";
export default async function (flow) {
  const cid = campId();
  const page = await login(flow, "director", "desktop");
  let res = await goto(page, "/admin/settings/messages");
  flow.check(res?.status() === 200, `Automatic messages loads (${res?.status()})`);
  const p = await pageProblem(page); if (p) flow.fail(p);
  await flow.shot(page, "messages");
  const all = page.getByRole("switch", { name: /^Form received:/ });
  const names = await all.evaluateAll((els) => els.map((e) => e.getAttribute("aria-label")));
  flow.check(names.length >= 1, `"Form received" switch present (${names.join(" / ")})`);
  // Per-audience switches (integration build): use the adult volunteers one, since the test submits returning_adult.
  const pick = names.length > 1 ? names.find((n) => /adult|volunteer/i.test(n)) ?? names[0] : names[0];
  const sw = page.getByRole("switch", { name: pick, exact: true });
  if ((await sw.getAttribute("aria-checked")) === "true") { await sw.click(); await page.waitForTimeout(1500); }
  await flow.shot(page, "messages-form-received-off");
  flow.note(`automatic_message_settings: ${sql(`select automatic_message_settings::text from public.camps where id='${cid}'`)}`);
  // Submit a form and check no "we received your form" message is queued for it
  const fam = await flow.page("desktop");
  const tag = uniq("am");
  const email = `${tag}@example.test`;
  await goto(fam, `/register/returning_adult?camp=${E2E.campSlug}`);
  const r = await completeForm(fam, flow, { age_you_will_be_at_camp: "44" }, { person: { first: "Mo", last: `Msg${tag}`, email, birth: "1982-02-02" } }, { shotEvery: false });
  flow.check(r.status === 200, `submission while off (${r.status})`);
  await fam.context().close();
  const queued = sql(`select count(*) from public.outgoing_messages where camp_id='${cid}' and recipients::text ilike '%${email}%' and subject ilike '%received your form%'`);
  flow.check(queued === "0", `no "Form received" email queued while switched off (${queued})`);
  const alert = sql(`select count(*) from public.outgoing_messages where camp_id='${cid}' and subject ilike 'New submission%' and body ilike '%Msg${tag}%'`);
  flow.note(`director alert still queued: ${alert}`);
  // switch back on
  await goto(page, "/admin/settings/messages");
  const sw2 = page.getByRole("switch", { name: pick.replace(/: (on|off)$/, ""), exact: false }).first();
  if ((await sw2.getAttribute("aria-checked")) === "false") { await sw2.click(); await page.waitForTimeout(1500); }

  // Features: turn off canteen and bunk notes
  res = await goto(page, "/admin/settings");
  flow.check(res?.status() === 200, `Camp settings loads (${res?.status()})`);
  await flow.shot(page, "settings");
  for (const label of ["Canteen", "Bunk notes"]) {
    const box = page.locator("label", { hasText: label }).filter({ has: page.locator("input[type=checkbox]") }).locator("input[type=checkbox]").first();
    await box.uncheck();
  }
  await page.getByRole("button", { name: "Save features" }).click();
  await page.waitForTimeout(2000);
  flow.note(`features: ${sql(`select features::text from public.camps where id='${cid}'`)}`);
  for (const vp of ["desktop", "phone"]) {
    const pg = vp === "desktop" ? page : await login(flow, "director", "phone");
    await goto(pg, "/admin");
    // open groups so every nav item renders
    for (const g of ["Mail", "Registration", "Camp admin"]) { const b = pg.getByRole("button", { name: g, exact: true }); if (await b.count()) { await b.first().click(); } }
    const nav = await pg.locator("nav[aria-label='Staff workspace']").innerText();
    await flow.shot(pg, "nav-features-off");
    flow.check(!/Canteen/.test(nav), `[${vp}] Canteen hidden from nav`);
    // Mail group shows only when opened; check by link href
    const bunk = await pg.locator("nav[aria-label='Staff workspace'] a[href='/admin/bunk-notes']").count();
    flow.check(bunk === 0, `[${vp}] Bunk notes hidden from nav`);
    if (vp === "phone") await pg.context().close();
  }
  const direct = await goto(page, "/canteen/pos");
  flow.note(`/canteen/pos with canteen off -> ${direct?.status()} ${page.url()}`);
  await flow.shot(page, "canteen-direct-when-off");
  // restore
  await goto(page, "/admin/settings");
  for (const label of ["Canteen", "Bunk notes"]) await page.locator("label", { hasText: label }).filter({ has: page.locator("input[type=checkbox]") }).locator("input[type=checkbox]").first().check();
  await page.getByRole("button", { name: "Save features" }).click();
  await page.waitForTimeout(1500);
  await page.context().close();
}
