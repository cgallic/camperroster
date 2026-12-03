import { E2E, goto, login, sql, campId, completeForm, uniq, tap } from "../lib.mjs";
export const title = "FIX: Volunteer Accept with an unfinished template offers Fix the template and Accept without email";
export default async function (flow) {
  const cid = campId();
  // Put the shipped placeholder back in the adult letter for this test, then restore it.
  const before = sql(`select body from public.email_templates where camp_id='${cid}' and code='volunteer_accepted_adult'`);
  if (before) sql(`update public.email_templates set body = body || E'\\n\\n{{requirements_list}}' where camp_id='${cid}' and code='volunteer_accepted_adult'`);
  try {
    const pg = await flow.page("desktop");
    const tag = uniq("awe");
    await goto(pg, `/register/new_adult?camp=${E2E.campSlug}`);
    const r = await completeForm(pg, flow, {}, { person: { first: "Avery", last: `Awe${tag}`, email: `${tag}@example.test`, birth: "1980-01-01" } }, { shotEvery: false });
    flow.check(r.status === 200, `adult volunteer submitted (${r.status})`);
    await pg.context().close();
    const page = await login(flow, "director", "phone");
    await goto(page, "/admin/intake");
    await page.getByRole("tab", { name: /Volunteers/ }).click();
    await page.getByPlaceholder(/Search name/).fill(`Awe${tag}`);
    await page.waitForTimeout(500);
    await tap(page.locator("button:visible", { hasText: /^Accept$/ }).first());
    await page.getByText("Loading the email").waitFor({ state: "detached", timeout: 30000 }).catch(() => {});
    await flow.shot(page, "drawer-template-unfinished");
    const dialog = page.getByRole("dialog");
    flow.check((await dialog.getByRole("link", { name: "Fix the template" }).count()) === 1, `"Fix the template" link shown`);
    const without = dialog.locator("button:visible", { hasText: /^Accept without email$/ });
    flow.check((await without.count()) === 1, `"Accept without email" offered`);
    if (await without.count()) {
      await tap(without);
      await page.waitForTimeout(2500);
      await flow.shot(page, "accepted-without-email");
      const st = sql(`select coalesce(status,'') || '|' || (decision_message_id is null)::text from public.staff_applications where camp_id='${cid}' and last_name='Awe${tag}'`);
      flow.check(st === "accepted|true", `accepted with no email queued (${st})`);
      const body = await page.locator("body").innerText();
      flow.check(/is accepted\. No email was sent\./.test(body), `notice says no email was sent`);
    }
    await page.context().close();
  } finally {
    if (before) sql(`update public.email_templates set body = $tb$${before}$tb$ where camp_id='${cid}' and code='volunteer_accepted_adult'`);
  }
}
