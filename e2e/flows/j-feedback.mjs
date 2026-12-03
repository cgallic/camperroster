import { goto, login, sql, campId } from "../lib.mjs";
export const title = "Feedback button submits";
export default async function (flow) {
  const cid = campId();
  for (const [who, vp] of [["director", "desktop"], ["registrar", "phone"]]) {
    const page = await login(flow, who, vp);
    await goto(page, "/admin/cabins");
    const btn = page.getByRole("button", { name: /Feedback/ }).first();
    flow.check((await btn.count()) > 0, `[${who}/${vp}] Feedback button visible`);
    if (!(await btn.isVisible())) { flow.fail(`[${who}/${vp}] Feedback button not visible at this width`); await flow.shot(page, "no-feedback"); continue; }
    await btn.click();
    await page.waitForTimeout(500);
    await flow.shot(page, `${who}-feedback-open`);
    const text = `E2E feedback from ${who} ${Date.now()}`;
    await page.locator("textarea").last().fill(text);
    const [resp] = await Promise.all([page.waitForResponse((r) => r.url().includes("/api/feedback"), { timeout: 15000 }).catch(() => null), page.getByRole("button", { name: /Send|Submit/ }).last().click()]);
    await page.waitForTimeout(1000);
    await flow.shot(page, `${who}-feedback-sent`);
    flow.check(resp?.status() === 200 || resp?.status() === 201, `[${who}] POST /api/feedback ${resp?.status()} ${resp ? (await resp.text()).slice(0, 150) : ""}`);
    const row = sql(`select count(*) from public.feedback_reports where camp_id='${cid}' and message ilike '%${text}%'`);
    flow.check(row === "1", `[${who}] feedback_reports row stored (${row})`);
    flow.check((await page.getByText("Thanks, Connor will see this.").count()) > 0, `[${who}] thank-you shown`);
    await page.context().close();
  }
}
