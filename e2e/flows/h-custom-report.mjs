import { goto, login, pageProblem, sql, campId } from "../lib.mjs";
import { readFileSync } from "node:fs";
export const title = "Custom report from a form field, save template, export CSV";
export default async function (flow) {
  const cid = campId();
  const page = await login(flow, "director", "desktop");
  const res = await goto(page, "/admin/exports");
  flow.check(res?.status() === 200, `Reports & exports loads (${res?.status()})`);
  const p = await pageProblem(page); if (p) flow.fail(p);
  await flow.shot(page, "exports");
  const name = `E2E report ${Date.now().toString(36)}`;
  await page.getByPlaceholder("Report name, e.g. Food allergies (kitchen)").fill(name);
  const colSel = page.locator("select").filter({ has: page.locator("option", { hasText: "Add a column" }) }).first();
  const opts = await colSel.locator("option").evaluateAll((os) => os.map((o) => ({ v: o.value, t: o.textContent, g: o.parentElement?.getAttribute("label") })));
  flow.note(`column groups: ${[...new Set(opts.map((o) => o.g).filter(Boolean))].join(", ")}; ${opts.length - 1} fields`);
  const formField = opts.find((o) => /church|hear about/i.test(o.t)) ?? opts.find((o) => o.g && !/camper|basic|family|contact/i.test(o.g)) ?? opts[1];
  flow.check(!!formField && /church|hear/i.test(formField.t), `a question from the form is offered as a column ("${formField?.t}" in ${formField?.g})`);
  for (const pick of [opts.find((o) => /first name/i.test(o.t)), opts.find((o) => /last name/i.test(o.t)), formField].filter(Boolean)) {
    await colSel.selectOption(pick.v);
    await page.waitForTimeout(200);
  }
  await page.getByRole("button", { name: "Show list" }).click();
  await page.waitForTimeout(2500);
  await flow.shot(page, "report-run");
  const tableTxt = await page.locator("table").last().innerText().catch(() => "");
  flow.check(/Test answer/.test(tableTxt), `report rows show the form answer ("Test answer")`);
  await page.getByRole("button", { name: /Save report|Save changes/ }).click();
  await page.waitForTimeout(2000);
  const saved = sql(`select count(*) from public.report_templates where camp_id='${cid}' and name='${name}'`);
  flow.check(saved === "1", `report template saved (${saved})`);
  const [dl] = await Promise.all([page.waitForEvent("download", { timeout: 20000 }).catch(() => null), page.getByRole("button", { name: "Download CSV" }).click()]);
  if (dl) {
    const path = `${flow.dir}/report.csv`;
    await dl.saveAs(path);
    const csv = readFileSync(path, "utf8");
    flow.check(csv.split("\n").length > 2 && /Test answer/.test(csv), `CSV downloaded (${dl.suggestedFilename()}, ${csv.split("\n").length} lines)`);
    flow.note(`CSV head: ${csv.split("\n").slice(0, 2).join(" / ").slice(0, 200)}`);
  } else flow.fail(`no CSV download event`);
  // reopen saved
  await goto(page, "/admin/exports");
  const chip = page.getByRole("button", { name });
  flow.check((await chip.count()) > 0, `saved report appears as a chip after reload`);
  await page.setViewportSize({ width: 390, height: 844 });
  await flow.shot(page, "exports-narrow");
  await page.context().close();
}
