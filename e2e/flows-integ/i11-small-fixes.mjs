import { BASE, goto, login, sql, campId, pageProblem } from "../lib.mjs";
export const title = "FIX: submission detail, switched-off features, bunk notes, header badge and Help, nurse nav";
export default async function (flow) {
  const cid = campId();

  // Submission detail from Current Intake.
  for (const vp of ["desktop", "phone"]) {
    const page = await login(flow, "director", vp);
    await goto(page, "/admin/intake");
    const open = page.locator("main button:visible.underline").first();
    const name = (await open.textContent())?.trim();
    await open.click();
    await page.getByText("Loading the answers").waitFor({ state: "detached", timeout: 30000 }).catch(() => {});
    await flow.shot(page, "submission-detail");
    const dialog = page.getByRole("dialog");
    const answers = await dialog.locator("dt").count();
    flow.check(answers >= 5, `[${vp}] opening ${name} shows the form answers (${answers})`);
    flow.check((await dialog.getByText("Documents", { exact: true }).count()) === 1, `[${vp}] the camper's documents are listed`);
    // Header: no "super admin" badge.
    const header = await page.locator("header").first().innerText();
    flow.check(!/super admin/i.test(header), `[${vp}] no "SUPER ADMIN" badge for the director`);
    await page.context().close();
  }
  for (const [who, vp] of [["registrar", "phone"], ["nurse", "phone"], ["counselor", "desktop"]]) {
    const page = await login(flow, who, vp);
    const res = await goto(page, who === "nurse" ? "/nurse/emar" : who === "counselor" ? "/counselor" : "/admin/intake");
    flow.check((await page.locator('header a[href="/admin/help"]').count()) === 1, `[${who}/${vp}] Help is in the header`);
    if (who === "nurse") {
      await flow.shot(page, "nurse-emar");
      flow.check(!/Director hub/.test(await page.locator("body").innerText()), `[nurse] eMAR has no "Director hub" link (${res?.status()})`);
    }
    await page.context().close();
  }

  // Switched-off features and bunk notes.
  const features = sql(`select coalesce(features::text,'{}') from public.camps where id='${cid}'`);
  const page = await login(flow, "director", "desktop");
  let r = await page.request.get(`${BASE}/api/portal/bunk-notes`);
  flow.check(r.status() === 200, `bunk notes API answers 200 on a database without the bunk_notes table (${r.status()} ${(await r.text()).slice(0, 80)})`);
  sql(`update public.camps set features = coalesce(features,'{}'::jsonb) || '{"canteen": false, "bunk_notes": false}'::jsonb where id='${cid}'`);
  try {
    for (const [url, text] of [["/canteen/pos", /Canteen is turned off/], ["/admin/bunk-notes", /Bunk notes is turned off/]]) {
      await goto(page, url);
      const p = await pageProblem(page); if (p) flow.fail(`${url}: ${p}`);
      await flow.shot(page, `off-${url.replace(/\//g, "_")}`);
      flow.check(text.test(await page.locator("body").innerText()), `${url} says it is turned off`);
    }
    r = await page.request.get(`${BASE}/api/portal/bunk-notes`);
    flow.check(r.status() === 200, `bunk notes API with the feature off: ${r.status()}`);
  } finally {
    sql(`update public.camps set features = '${features.replace(/'/g, "''")}'::jsonb where id='${cid}'`);
  }
  await page.context().close();
}
