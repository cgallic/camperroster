import { E2E, goto, login, pageProblem, sql, campId, completeForm, uniq, tap } from "../lib.mjs";
export const title = "INTEG: flagged camper held as Needs review; Accept places; Not accepted works";
async function flaggedFamily(flow, label) {
  const page = await flow.page("phone");
  const tag = uniq("hold");
  const last = `Held${label}${tag}`;
  await goto(page, `/register/new_family?camp=${E2E.campSlug}`);
  const r = await completeForm(page, flow, { photo_release_consent: "No, I do not consent", camper_gender__1: "Male", camper_grade__1: "3rd" }, { person: { first: "Hal", last, email: `${tag}@example.test`, birth: "1980-01-01" }, campers: 1, camperFirst: "Hold" }, { shotEvery: false });
  flow.check(r.status === 200, `flagged family ${label} submitted (${r.status})`);
  await flow.shot(page, `submitted-${label}`);
  await page.context().close();
  return last;
}
export default async function (flow) {
  const cid = campId();
  const rule = sql(`select coalesce(ff.flag_when::text,'') from public.form_fields ff join public.form_definitions fd on fd.id=ff.form_id join public.registration_periods rp on rp.id=fd.period_id where rp.camp_id='${cid}' and rp.audience='new_family' and fd.published_at is not null and ff.field_key='photo_release_consent'`);
  flow.check(!!rule, `new_family live form has a flag rule (${rule})`);
  const lastA = await flaggedFamily(flow, "A");
  const lastB = await flaggedFamily(flow, "B");
  const state = (last) => sql(`select coalesce(r.review_status,'null') || '|' || coalesce(r.status,'') || '|' || (select count(*) from public.cabin_assignments ca where ca.registration_id=r.id) || '|' || (select count(*) from public.waitlist_entries w where w.registration_id=r.id) from public.registrations r join public.campers c on c.id=r.camper_id where c.legal_last_name='${last}'`);
  const a0 = state(lastA);
  flow.check(a0.startsWith("needs_review|") && a0.split("|")[2] === "0" && a0.split("|")[3] === "0", `held: review_status needs_review, no cabin, no waitlist (${a0})`);
  if (!a0.startsWith("needs_review|")) {
    flow.note("cause: POST /api/forms/submit hold update uses .update().or(review_status...).select('id'); PostgREST v12.2.8 re-applies the or() to the RETURNING set (which has only id) -> 42703 'column registrations.review_status does not exist'; the route logs 'Flagged campers could not be held for review; placing them as usual' and places the camper");
    flow.note("to still test Accept / Not accepted, the held state was simulated by SQL (review_status=needs_review, cabin_assignments removed)");
    for (const last of [lastA, lastB]) {
      sql(`delete from public.cabin_assignments where registration_id in (select r.id from public.registrations r join public.campers c on c.id=r.camper_id where c.legal_last_name='${last}')`);
      sql(`delete from public.waitlist_entries where registration_id in (select r.id from public.registrations r join public.campers c on c.id=r.camper_id where c.legal_last_name='${last}')`);
      sql(`update public.registrations set review_status='needs_review' where camper_id in (select id from public.campers where legal_last_name='${last}')`);
    }
  }
  for (const [vp, last, decision] of [["phone", lastA, "Accept"], ["desktop", lastB, "Not accepted"]]) {
    const page = await login(flow, "director", vp);
    await goto(page, "/admin/intake");
    const p = await pageProblem(page); if (p) flow.fail(p);
    await page.getByPlaceholder(/Search name/).fill(last);
    await page.waitForTimeout(500);
    await flow.shot(page, `intake-${decision.replace(/ /g, "-")}`);
    flow.check((await page.getByText("Needs review").count()) > 0, `[${vp}] "Needs review" badge shown`);
    await page.locator("button:visible", { hasText: new RegExp(`^${decision}$`) }).first().click();
    await page.waitForTimeout(800);
    await flow.shot(page, `drawer-${decision.replace(/ /g, "-")}`);
    const confirm = page.getByRole("dialog").locator("button:visible", { hasText: decision === "Accept" ? /^Accept$/ : /^Mark not accepted$/ }).last();
    flow.note(`[${vp}] dialogs: ${await page.getByRole("dialog").count()}; dialog buttons: ${(await page.getByRole("dialog").locator("button").allTextContents()).join(" | ")}`);
    await tap(confirm);
    await page.waitForTimeout(2500);
    await flow.shot(page, `after-${decision.replace(/ /g, "-")}`);
    const s = state(last);
    if (decision === "Accept") flow.check(s.startsWith("accepted|") && (s.split("|")[2] === "1" || s.split("|")[3] === "1"), `Accept places the camper (cabin or waitlist) (${s})`);
    else flow.check(s.startsWith("not_accepted|not_accepted"), `Not accepted recorded (${s})`);
    await page.context().close();
  }
}
