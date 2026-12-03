import { goto, login, pageProblem, sql, campId } from "../lib.mjs";
export const title = "Volunteer meeting sign-in / clearances";
export default async function (flow) {
  const cid = campId();
  const page = await login(flow, "director", "desktop");
  const res = await goto(page, "/admin/meetings");
  flow.check(res?.status() === 200, `meetings loads (${res?.status()})`);
  const p = await pageProblem(page); if (p) flow.fail(p);
  await flow.shot(page, "meetings");
  await page.getByLabel("Meeting name").fill("Volunteer orientation (e2e)");
  await page.getByLabel("Date").fill("2027-06-01");
  await page.getByRole("button", { name: "Add meeting" }).click();
  await page.waitForURL(/\/admin\/meetings\/[0-9a-f-]{36}/, { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(1500);
  flow.check(/\/admin\/meetings\/[0-9a-f-]{36}/.test(page.url()), `meeting created and opened (${page.url().replace(/.*admin/, "/admin")})`);
  const p2 = await pageProblem(page); if (p2) flow.fail(p2);
  await flow.shot(page, "roster");
  const txt = await page.locator("main").innerText();
  flow.check(/Still needed|All required documents in/.test(txt), `clearance status shown per volunteer`);
  const signIn = page.getByRole("button", { name: "Sign in", exact: true }).first();
  if (await signIn.count()) {
    await signIn.click();
    await page.waitForTimeout(1500);
    await flow.shot(page, "after-sign-in");
    const n = sql(`select count(*) from public.staff_meeting_attendance where camp_id='${cid}'`);
    flow.check(Number(n) >= 1, `attendance stored (${n})`);
  } else flow.fail(`no volunteers listed to sign in`);
  const phone = await login(flow, "director", "phone");
  await goto(phone, page.url());
  await flow.shot(phone, "roster");
  await phone.context().close();
  await page.context().close();
}
