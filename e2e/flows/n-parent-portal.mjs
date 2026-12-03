import { E2E, BASE, goto, pageProblem, sql, campId, login } from "../lib.mjs";
import { createRequire } from "node:module";
export const title = "Parent family portal";
export default async function (flow) {
  const cid = campId();
  // How would a parent who used the public form get in?
  const pub = await flow.page("phone");
  await goto(pub, `/register/new_family?camp=${E2E.campSlug}`);
  const link = pub.getByRole("link", { name: /Parent sign in/ });
  flow.check((await link.count()) > 0, `"Parent sign in" link on the public form`);
  if (await link.count()) {
    await link.click();
    await pub.waitForLoadState("domcontentloaded");
    await pub.waitForTimeout(1000);
    await flow.shot(pub, "parent-sign-in");
    const t = await pub.locator("body").innerText();
    flow.note(`Parent sign in lands on ${pub.url().replace(BASE, "")}: ${t.replace(/\s+/g, " ").slice(0, 200)}`);
    if (!/magic|email me|send.*link|forgot|reset/i.test(t)) flow.warn(`Parent sign-in asks for a password, but a family that registered on the public form never set one`);
  }
  await pub.context().close();
  // Simulate a parent with an account (local admin API) for a guardian from flow a.
  const g = sql(`select g.email from public.guardians g join public.campers c on c.guardian_id=g.id where g.camp_id='${cid}' and c.legal_last_name like 'Newfam%' order by c.created_at desc limit 1`);
  if (!g) return flow.fail("no guardian from flow a");
  const { createClient } = createRequire(import.meta.url)("@supabase/supabase-js");
  const env = Object.fromEntries((await import("node:fs")).readFileSync(new URL("../../.env.local", import.meta.url), "utf8").split("\n").filter((l) => l.includes("=") && !l.startsWith("#")).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)]));
  const admin = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);
  const pw = "e2e-Parent-pass-1";
  const { data: list } = await admin.auth.admin.listUsers({ perPage: 1000 });
  const existing = list.users.find((u) => u.email === g);
  if (existing) await admin.auth.admin.updateUserById(existing.id, { password: pw });
  else await admin.auth.admin.createUser({ email: g, password: pw, email_confirm: true });
  for (const vp of ["phone", "desktop"]) {
    const page = await flow.page(vp);
    await goto(page, "/login?next=/portal");
    await page.fill('input[type="email"]', g);
    await page.fill('input[type="password"]', pw);
    await page.click('button[type="submit"]');
    await page.waitForTimeout(3000);
    flow.note(`[${vp}] after parent login: ${page.url().replace(BASE, "")}`);
    if (!page.url().includes("/portal")) await goto(page, "/portal");
    const p = await pageProblem(page); if (p) flow.fail(`[${vp}] portal: ${p}`);
    await flow.shot(page, "portal");
    const t = await page.locator("body").innerText();
    flow.check(/Your registrations/.test(t), `[${vp}] portal shows "Your registrations"`);
    flow.check(/Kid1|Kid2/.test(t), `[${vp}] portal lists the family's campers`);
    flow.note(`[${vp}] portal text: ${t.replace(/\s+/g, " ").slice(0, 300)}`);
    await page.context().close();
  }
}
