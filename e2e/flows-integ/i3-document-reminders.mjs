import { BASE, goto, login, pageProblem, sql, campId } from "../lib.mjs";
export const title = "INTEG: scheduled document reminders queue exactly once";
export default async function (flow) {
  const cid = campId();
  // Test setup: put the active season's forms due date 7 days out so "7 days before" is today.
  const due = sql(`select (current_date + 7)::text`);
  const oldDue = sql(`select forms_due_on from public.seasons where camp_id='${cid}' and is_active`);
  sql(`update public.seasons set forms_due_on = current_date + 7 where camp_id='${cid}' and is_active`);
  const page = await login(flow, "director", "desktop");
  await goto(page, "/admin/settings/messages");
  const p = await pageProblem(page); if (p) flow.fail(p);
  const card = page.locator("article#msg-documents_reminder_scheduled");
  await card.scrollIntoViewIfNeeded().catch(() => {});
  await card.locator("label:has-text('Days before due date') input").fill("7");
  await card.locator("label:has-text('Days after due date') input").fill("3");
  await card.getByRole("button", { name: "Save days" }).click();
  await page.waitForTimeout(2000);
  await flow.shot(page, "reminder-days-saved");
  const days = sql(`select coalesce(document_reminder_days_before::text,'null') || '/' || coalesce(document_reminder_days_after::text,'null') from public.camps where id='${cid}'`);
  flow.check(days === "7/3", `days saved (${days})`);
  await page.context().close();
  const call = async () => {
    const r = await fetch(`${BASE}/api/mail/document-reminders`, { headers: { Authorization: "Bearer local-e2e-cron" } });
    return [r.status, await r.text()];
  };
  const unauth = await fetch(`${BASE}/api/mail/document-reminders`);
  flow.check(unauth.status === 401, `no secret -> 401 (${unauth.status})`);
  const before = sql(`select count(*) from public.outgoing_messages where camp_id='${cid}'`);
  const [s1, b1] = await call();
  const mid = sql(`select count(*) from public.outgoing_messages where camp_id='${cid}'`);
  const sends1 = sql(`select count(*) from public.document_reminder_sends where camp_id='${cid}'`);
  const [s2, b2] = await call();
  const after = sql(`select count(*) from public.outgoing_messages where camp_id='${cid}'`);
  const sends2 = sql(`select count(*) from public.document_reminder_sends where camp_id='${cid}'`);
  flow.note(`run 1: ${s1} ${b1.slice(0, 300)}`);
  flow.note(`run 2: ${s2} ${b2.slice(0, 300)}`);
  flow.check(s1 === 200 && s2 === 200, `both runs 200`);
  flow.check(Number(mid) > Number(before), `first run queued reminders (${before} -> ${mid}; sends ${sends1})`);
  flow.check(after === mid && sends2 === sends1, `second run queued nothing new (${mid} -> ${after}; sends ${sends1} -> ${sends2})`);
  const sample = sql(`select subject || ' | ' || left(replace(body, E'\\n', ' '), 200) from public.outgoing_messages where camp_id='${cid}' order by created_at desc limit 1`);
  flow.note(`sample reminder: ${sample}`);
  sql(`update public.seasons set forms_due_on = '${oldDue}' where camp_id='${cid}' and is_active`);
}
