import { E2E, goto, login, pageProblem, sql, campId, completeForm, uniq } from "../lib.mjs";
export const title = "INTEG: edit, preview, save a message template; per-audience receipt used";
export default async function (flow) {
  const cid = campId();
  const page = await login(flow, "director", "desktop");
  const res = await goto(page, "/admin/settings/messages");
  flow.check(res?.status() === 200, `messages page loads (${res?.status()})`);
  const p = await pageProblem(page); if (p) flow.fail(p);
  await flow.shot(page, "messages");
  const card = page.locator("article#msg-form_confirmation_teen");
  flow.check((await card.count()) === 1, `teen receipt card present`);
  await card.getByRole("button", { name: "Edit wording" }).click();
  const marker = `E2E-TEEN-${Date.now().toString(36)}`;
  await card.locator("label:has-text('Subject') input").fill(`{{camp_name}}: thanks, teen volunteer ${marker}`);
  const body = await card.locator("textarea").inputValue();
  await card.locator("textarea").fill(`${body || "Hi {{first_name}},"}\n\n${marker} body line.`);
  await card.getByRole("button", { name: "Preview", exact: true }).click();
  await page.waitForTimeout(1500);
  await flow.shot(page, "teen-preview");
  const prev = await card.innerText();
  flow.check(prev.includes("Preview of your edit") && prev.includes(marker), `preview shows the edit`);
  await card.getByRole("button", { name: "Save wording" }).click();
  await page.waitForTimeout(2000);
  await flow.shot(page, "teen-saved");
  const saved = sql(`select count(*) from public.email_templates where camp_id='${cid}' and code='form_received_teen' and subject like '%${marker}%'`);
  flow.check(saved === "1", `email_templates row saved (${saved})`);
  await page.context().close();
  // Teen applies; receipt should use the teen template; an adult should not.
  for (const [aud, birth, age, extra] of [["teen_volunteer", "2010-01-15", "17", { what_grade_will_you_have_completed_in_june: "11th" }], ["returning_adult", "1977-02-02", "49", {}]]) {
    const pg = await flow.page("desktop");
    const tag = uniq("rc");
    const email = `${tag}@example.test`;
    await goto(pg, `/register/${aud}?camp=${E2E.campSlug}`);
    const r = await completeForm(pg, flow, { age_you_will_be_at_camp: age, ...extra }, { person: { first: "Tess", last: `Rcpt${tag}`, email, birth } }, { shotEvery: false });
    flow.check(r.status === 200, `${aud} submitted (${r.status})`);
    await pg.context().close();
    const subj = sql(`select coalesce(string_agg(subject, ' / '),'') from public.outgoing_messages where camp_id='${cid}' and recipients::text ilike '%${email}%'`);
    flow.note(`${aud} receipt subject(s): ${subj}`);
    if (aud === "teen_volunteer") flow.check(subj.includes(marker), `teen receipt uses the edited teen template`);
    else flow.check(!subj.includes(marker) && subj.length > 0, `adult receipt does not use the teen template`);
  }
}
