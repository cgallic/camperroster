import { BASE, goto, login, pageProblem, sql, campId, mailpitMessages, tap } from "../lib.mjs";
export const title = "Volunteer Accept with acceptance email";
/** The one-time setup a camp must do: replace the placeholder the standard acceptance letters ship with. */
async function fixTemplates(flow) {
  const page = await login(flow, "director", "desktop");
  await goto(page, "/admin/mail/templates");
  await flow.shot(page, "templates-before");
  const add = page.getByRole("button", { name: "Add them" });
  if (await add.count()) { await add.click(); await page.waitForTimeout(2000); }
  for (const [code, key, text] of [["volunteer_accepted_adult", "requirements_list", "- Protecting God's Children\n- VIRTUS training\n- Background check"], ["volunteer_accepted_teen", "recommendation_form", "https://example.test/recommendation-form"]]) {
    const card = page.locator(`article#template-${code}`);
    if (!(await card.count())) { flow.fail(`template ${code} not listed on Mail > Templates`); continue; }
    await card.getByRole("button", { name: "Edit" }).click();
    const ta = card.locator("textarea");
    const body = await ta.inputValue();
    await ta.fill(body.replace(`{{${key}}}`, text));
    await card.getByRole("button", { name: "Save template" }).click();
    await page.waitForTimeout(1500);
  }
  await flow.shot(page, "templates-after");
  await page.context().close();
}

export default async function (flow) {
  const cid = campId();
  let fixed = false;
  const pending = (where) => sql(`select id || '|' || first_name || ' ' || last_name || '|' || email from public.staff_applications where camp_id='${cid}' and coalesce(status,'') not in ('accepted','declined','not_accepted','rejected') and ${where} order by created_at limit 1`);
  for (const [kind, where] of [["adult", "role_applied not ilike '%teen%'"], ["teen", "role_applied ilike '%teen%'"]]) {
    const row = pending(where);
    if (!row) { flow.fail(`no pending ${kind} volunteer to accept (run flow c first)`); continue; }
    const [id, name, email] = row.split("|");
    let page = await login(flow, "director", kind === "adult" ? "desktop" : "phone");
    await goto(page, "/admin/intake");
    const p = await pageProblem(page); if (p) flow.fail(p);
    await page.getByRole("tab", { name: /Volunteers/ }).click();
    await page.getByPlaceholder(/Search name/).fill(name.split(" ")[1]);
    await page.waitForTimeout(400);
    await flow.shot(page, `${kind}-volunteers-tab`);
    await page.getByRole("button", { name: "Accept", exact: true }).first().click();
    await page.waitForTimeout(1000);
    await page.getByText("Loading the email").waitFor({ state: "detached", timeout: 30000 }).catch(() => flow.warn(`[${kind}] drawer still "Loading the email..." after 30s`));
    await flow.shot(page, `${kind}-accept-drawer`);
    const drawerText = await page.locator("body").innerText();
    if (/cannot be sent yet/.test(drawerText)) {
      flow.warn(`[${kind}] out of the box, Accept is blocked: ${drawerText.match(/cannot be sent yet\.[\s\S]{0,160}/)?.[0].replace(/\s+/g, " ")}`);
      if (!fixed) { fixed = true; await page.context().close(); await fixTemplates(flow); }
      else await page.context().close();
      const again = await login(flow, "director", kind === "adult" ? "desktop" : "phone");
      await goto(again, "/admin/intake");
      await again.getByRole("tab", { name: /Volunteers/ }).click();
      await again.getByPlaceholder(/Search name/).fill(name.split(" ")[1]);
      await again.getByRole("button", { name: "Accept", exact: true }).first().click();
      await again.waitForTimeout(1000);
      await again.getByText("Loading the email").waitFor({ state: "detached", timeout: 30000 }).catch(() => {});
      await flow.shot(again, `${kind}-accept-drawer-after-template-fix`);
      page = again;
    }
    const send = page.getByRole("button", { name: "Accept and send email" });
    if (!(await send.isEnabled())) { flow.fail(`[${kind}] "Accept and send email" disabled`); await page.context().close(); continue; }
    const [resp] = await Promise.all([page.waitForResponse((r) => r.url().includes(`/api/admin/volunteers/${id}/decision`) && r.request().method() === "POST"), tap(send)]);
    const body = await resp.json().catch(() => ({}));
    await page.waitForTimeout(1500);
    await flow.shot(page, `${kind}-after-accept`);
    flow.check(resp.status() === 200, `[${kind}] decision POST ${resp.status()} ${JSON.stringify(body).slice(0, 200)}`);
    const st = sql(`select coalesce(status,'') || '|' || coalesce(decision_message_id::text,'') from public.staff_applications where id='${id}'`);
    flow.check(st.startsWith("accepted"), `[${kind}] application status (${st})`);
    const msg = st.split("|")[1] ? sql(`select status || ' | ' || subject || ' | ' || recipients::text from public.outgoing_messages where id='${st.split("|")[1]}'`) : "";
    flow.check(!!msg, `[${kind}] acceptance email row: ${msg.slice(0, 240)}`);
    await fetch(`${BASE}/api/mail/dispatch`, { headers: { Authorization: "Bearer local-e2e-cron" } }).catch(() => {});
    const mails = (await mailpitMessages()).filter((m) => JSON.stringify(m).includes(email));
    flow.note(`[${kind}] mailpit messages mentioning ${email}: ${mails.map((m) => m.Subject).join(" / ") || "none"}`);
    flow.check(mails.some((m) => /accept|welcome|confirm/i.test(m.Subject)), `[${kind}] acceptance email captured in local mailpit`);
    await page.context().close();
  }
}
