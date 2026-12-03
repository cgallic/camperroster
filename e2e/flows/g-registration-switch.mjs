import { BASE, E2E, goto, login, pageProblem, sql, campId, completeForm, uniq } from "../lib.mjs";
export const title = "Registration on/off switch and private invite links";
export default async function (flow) {
  try { await body(flow); } finally { sql(`update public.camps set registration_open = true where slug = '${E2E.campSlug}'`); }
}
async function body(flow) {
  const cid = campId();
  const dir = await login(flow, "director", "desktop");
  await goto(dir, "/admin/forms");
  const p = await pageProblem(dir); if (p) flow.fail(p);
  await flow.shot(dir, "forms-page");
  const sw = dir.getByRole("switch", { name: "Registration on or off" });
  flow.check((await sw.count()) === 1, `switch present`);
  if ((await sw.getAttribute("aria-checked")) === "true") {
    dir.once("dialog", (d) => d.accept());
    await sw.click();
    await dir.waitForTimeout(2000);
  }
  await flow.shot(dir, "switched-off");
  flow.check(sql(`select registration_open from public.camps where id='${cid}'`) === "f", `camps.registration_open is false`);

  // Public form is closed for everyone
  const pub = await flow.page("phone");
  await goto(pub, `/register/new_family?camp=${E2E.campSlug}`);
  await flow.shot(pub, "public-closed");
  const closedTxt = await pub.locator("body").innerText();
  flow.check((await pub.locator("form").count()) === 0, `public form hidden while off ("${closedTxt.replace(/\s+/g, " ").slice(0, 120)}")`);
  // Direct POST is refused too
  const formId = sql(`select fd.id from public.form_definitions fd join public.registration_periods rp on rp.id=fd.period_id where rp.camp_id='${cid}' and rp.audience='new_adult' and fd.published_at is not null`);
  const api = await pub.request.post(`${BASE}/api/forms/submit`, { data: { form_id: formId, audience: "new_adult", token: null, answers: {} } });
  flow.check(api.status() >= 400, `API refuses a submission while off (${api.status()})`);
  await pub.context().close();

  // Create links for every form
  const label = uniq("Leadership test ");
  await dir.getByLabel("Who the links are for").fill(label);
  await dir.getByRole("button", { name: "Create links for every form" }).click();
  await dir.waitForTimeout(2500);
  await flow.shot(dir, "links-created");
  const links = await dir.locator("code.break-all").allInnerTexts();
  flow.check(links.length === 5, `5 invite links shown (${links.length})`);
  flow.note(`sample link: ${links[0] ?? "none"}`);
  const famLink = links.find((l) => /new_family/.test(l));
  if (famLink) {
    const page = await flow.page("phone");
    await goto(page, famLink.replace(/^https?:\/\/[^/]+/, ""));
    await flow.shot(page, "invite-link-open");
    const hasForm = (await page.locator("form").count()) > 0;
    flow.check(hasForm, `new_family invite link opens the form while registration is off`);
    if (hasForm) {
      const tag = uniq("inv");
      const r = await completeForm(page, flow, {}, { person: { first: "Ivy", last: `Invite${tag}`, email: `${tag}@example.test`, birth: "1981-01-01" }, campers: 1, camperFirst: "Inv" }, { shotEvery: false });
      flow.check(r.status === 200, `submission through the invite link while off (${r.status} ${JSON.stringify(r.body).slice(0, 160)})`);
      await flow.shot(page, "invite-submitted");
    }
    await page.context().close();
  }
  // Turn it back on
  await goto(dir, "/admin/forms");
  const sw2 = dir.getByRole("switch", { name: "Registration on or off" });
  if ((await sw2.getAttribute("aria-checked")) === "false") {
    dir.once("dialog", (d) => d.accept());
    await sw2.click();
    await dir.waitForTimeout(2000);
  }
  flow.check(sql(`select registration_open from public.camps where id='${cid}'`) === "t", `switched back on`);
  await dir.context().close();
  // Registrar cannot toggle
  const reg = await login(flow, "registrar", "desktop");
  await goto(reg, "/admin/forms");
  await flow.shot(reg, "registrar-forms");
  flow.check((await reg.getByRole("switch", { name: "Registration on or off" }).count()) === 0, `registrar sees no switch`);
  await reg.context().close();
}
