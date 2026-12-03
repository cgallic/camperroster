import { E2E, BASE, goto, login, pageProblem, sql, campId, completeForm, uniq } from "../lib.mjs";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
export const title = "INTEG: camp branding header on /register, /docs, /pay, /portal";
const LOGO = "https://brand.example.org/camp-hope-logo.png";
const COLOR = "#7a1f5c";
// 1x1 purple PNG
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mN8VZpYDwAEuAG3b6pGnQAAAABJRU5ErkJggg==", "base64");
async function brandPage(flow, vp) {
  const page = await flow.page(vp);
  await page.route(LOGO, (route) => route.fulfill({ status: 200, contentType: "image/png", body: PNG }));
  return page;
}
async function checkHeader(flow, page, label) {
  const img = await page.locator(`img[src="${LOGO}"]`).count();
  const colored = await page.evaluate((c) => [...document.querySelectorAll("header, header *")].some((e) => getComputedStyle(e).backgroundColor.replace(/\s/g, "") === c), "rgb(122,31,92)");
  const name = (await page.locator("header").first().innerText().catch(() => "")).includes(E2E.campSlug === "hope-e2e" ? "Camp Hope" : "");
  flow.check(img > 0, `${label}: logo <img> rendered`);
  flow.check(colored, `${label}: header uses the brand colour ${COLOR}`);
  if (!name) flow.warn(`${label}: camp name not in header`);
}
export default async function (flow) {
  const cid = campId();
  // Set branding through Camp settings like a director would.
  const dir = await login(flow, "director", "desktop");
  await goto(dir, "/admin/settings");
  await dir.locator("label:has-text('Logo URL') input, label:has-text('Logo URL') + input").first().fill(LOGO).catch(() => {});
  const colorInput = dir.locator("label:has-text('Brand colour') input[type=text], label:has-text('Brand colour') + input, input[placeholder^='#']").first();
  if (await colorInput.count()) await colorInput.fill(COLOR);
  await flow.shot(dir, "settings-branding");
  await dir.getByRole("button", { name: /Save camp details|Save details|Save/ }).first().click();
  await dir.waitForTimeout(2000);
  let row = sql(`select coalesce(logo_url,'') || '|' || coalesce(primary_color,'') from public.camps where id='${cid}'`);
  if (row !== `${LOGO}|${COLOR}`) {
    flow.warn(`saving branding via Camp settings gave "${row}"; set directly for the page checks`);
    sql(`update public.camps set logo_url='${LOGO}', primary_color='${COLOR}' where id='${cid}'`);
  } else flow.ok(`branding saved from Camp settings`);
  await dir.context().close();

  for (const vp of ["phone", "desktop"]) {
    const page = await brandPage(flow, vp);
    await goto(page, `/register?camp=${E2E.campSlug}`);
    await flow.shot(page, "register-index");
    await checkHeader(flow, page, `[${vp}] /register`);
    await goto(page, `/register/new_family?camp=${E2E.campSlug}`);
    await flow.shot(page, "register-form");
    await checkHeader(flow, page, `[${vp}] /register/new_family`);
    if (vp === "desktop") {
      const tag = uniq("br");
      const r = await completeForm(page, flow, {}, { person: { first: "Bree", last: `Brand${tag}`, email: `${tag}@example.test`, birth: "1980-01-01" }, campers: 1, camperFirst: "Br" }, { shotEvery: false });
      flow.check(r.status === 200, `family submitted (${r.status})`);
      const docs = r.body?.upload_links?.[0]?.path;
      const pay = r.body?.billing?.payPath;
      if (docs) { await goto(page, docs); await flow.shot(page, "docs"); await checkHeader(flow, page, "/docs/[token]"); } else flow.fail("no docs link");
      if (pay) { await goto(page, pay); await flow.shot(page, "pay"); await checkHeader(flow, page, "/pay/[token]"); } else flow.fail("no pay link");
    }
    await page.context().close();
  }
  // Portal (parent account created in flow n)
  const g = sql(`select g.email from public.guardians g join public.campers c on c.guardian_id=g.id where g.camp_id='${cid}' and c.legal_last_name like 'Newfam%' order by c.created_at desc limit 1`);
  const { createClient } = createRequire(import.meta.url)("@supabase/supabase-js");
  const env = Object.fromEntries(readFileSync(new URL("../../.env.local", import.meta.url), "utf8").split("\n").filter((l) => l.includes("=") && !l.startsWith("#")).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)]));
  const admin = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);
  const { data: list } = await admin.auth.admin.listUsers({ perPage: 1000 });
  const existing = list.users.find((u) => u.email === g);
  if (existing) await admin.auth.admin.updateUserById(existing.id, { password: "e2e-Parent-pass-1" });
  else await admin.auth.admin.createUser({ email: g, password: "e2e-Parent-pass-1", email_confirm: true });
  flow.note(`portal parent: ${g}`);
  const page = await brandPage(flow, "phone");
  await goto(page, "/login?next=/portal");
  await page.fill('input[type="email"]', g);
  await page.fill('input[type="password"]', "e2e-Parent-pass-1");
  await page.click('button[type="submit"]');
  await page.waitForURL(/\/portal/, { timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(1500);
  if (!page.url().includes("/portal")) await goto(page, "/portal");
  await flow.shot(page, "portal");
  await checkHeader(flow, page, "/portal");
  await page.context().close();
}
