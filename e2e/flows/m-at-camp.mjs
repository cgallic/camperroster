import { goto, login, pageProblem, sql, campId } from "../lib.mjs";
export const title = "Check-in, eMAR/nurse and counselor pages";
export default async function (flow) {
  const cid = campId();
  // Check-in (registrar, phone)
  const reg = await login(flow, "registrar", "phone");
  let res = await goto(reg, "/admin/checkin");
  flow.check(res?.status() === 200, `check-in loads for registrar (${res?.status()})`);
  let p = await pageProblem(reg); if (p) flow.fail(`check-in: ${p}`);
  await flow.shot(reg, "checkin");
  const first = reg.locator("main button:has-text('Awaiting')").first();
  if (await first.count()) {
    await first.click();
    await flow.shot(reg, "checkin-selected");
    const [resp] = await Promise.all([reg.waitForResponse((r) => r.url().includes("/api/admin/checkin"), { timeout: 15000 }).catch(() => null), reg.getByRole("button", { name: /Confirm check-in/ }).click()]);
    await reg.waitForTimeout(1200);
    await flow.shot(reg, "checkin-done");
    flow.check(resp?.status() === 200, `check-in POST ${resp?.status()} ${resp ? (await resp.text()).slice(0, 150) : ""}`);
    flow.check((await reg.getByText(/Checked in/).count()) > 0, `"Checked in" confirmation shown`);
    flow.note(`checked_in rows: ${sql(`select count(*) from public.registrations where camp_id='${cid}' and checked_in`)}`);
  } else flow.fail(`no campers awaiting check-in`);
  await reg.context().close();

  // Nurse eMAR
  const nurse = await login(flow, "nurse", "desktop");
  res = await goto(nurse, "/nurse/emar");
  flow.check(res?.status() === 200, `eMAR loads for nurse (${res?.status()})`);
  p = await pageProblem(nurse); if (p) flow.fail(`emar: ${p}`);
  await flow.shot(nurse, "emar");
  const add = nurse.getByRole("button", { name: /Add medication/ });
  if (await add.count()) {
    await add.click();
    const camperSel = nurse.locator("label:has-text('Camper') select");
    const v = await camperSel.locator("option").evaluateAll((os) => os.map((o) => o.value).find(Boolean));
    if (v) await camperSel.selectOption(v);
    await nurse.getByPlaceholder("e.g. Cetirizine").fill("Cetirizine");
    await nurse.getByPlaceholder("e.g. 10 mg / 1 tablet").fill("10 mg");
    await nurse.getByPlaceholder("By mouth, inhaled, topical…").fill("By mouth");
    await nurse.getByPlaceholder("08:00, 20:00").fill("08:00");
    await nurse.locator("label:has-text('Start date') input").fill(new Date().toISOString().slice(0, 10));
    await nurse.locator("label:has-text('End date') input").fill(new Date(Date.now() + 86400000).toISOString().slice(0, 10));
    await flow.shot(nurse, "emar-new-order");
    await nurse.getByRole("button", { name: /Add and schedule doses|^Save/ }).last().click();
    await nurse.waitForTimeout(2000);
    await flow.shot(nurse, "emar-after-save");
    const n = sql(`select count(*) from public.camper_medications where camp_id='${cid}'`);
    flow.check(Number(n) >= 1, `medication order stored (${n})`);
    const err = (await nurse.locator(".text-alert-red, [role=alert]").allInnerTexts()).join(" | ");
    if (err) flow.note(`emar messages: ${err.slice(0, 200)}`);
    // The order starts today so a dose is due on today's eMAR.
    await nurse.reload();
    await nurse.waitForTimeout(1500);
    const give = nurse.getByRole("button", { name: /Record administered dose/ }).first();
    flow.check((await give.count()) > 0, `a dose for today appears on the eMAR`);
    if (await give.count()) {
      const [resp] = await Promise.all([nurse.waitForResponse((r) => r.url().includes("/api/nurse"), { timeout: 15000 }).catch(() => null), give.click()]);
      await nurse.waitForTimeout(1500);
      await flow.shot(nurse, "emar-dose-recorded");
      flow.check(resp?.status() === 200 && (await nurse.getByText(/^Recorded /).count()) > 0, `dose recorded (${resp?.status()})`);
    }
  } else flow.fail(`no "Add medication" button`);
  const np = await login(flow, "nurse", "phone");
  await goto(np, "/nurse/emar");
  await flow.shot(np, "emar");
  await np.context().close();
  await nurse.context().close();

  // Counselor
  for (const vp of ["phone", "desktop"]) {
    const c = await login(flow, "counselor", vp);
    res = await goto(c, "/counselor");
    flow.check(res?.status() === 200, `[${vp}] counselor roster loads (${res?.status()})`);
    p = await pageProblem(c); if (p) flow.fail(`counselor: ${p}`);
    await flow.shot(c, "counselor");
    const t = await c.locator("main").innerText();
    flow.note(`[${vp}] counselor sees: ${t.replace(/\s+/g, " ").slice(0, 160)}`);
    await c.context().close();
  }
}
