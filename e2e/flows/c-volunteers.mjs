import { E2E, goto, completeForm, pageProblem, sql, uniq } from "../lib.mjs";
export const title = "Adult and teen volunteer applications";
const forms = [
  { audience: "new_adult", birth: "1979-03-03", age: "47" },
  { audience: "returning_adult", birth: "1975-09-09", age: "51" },
  { audience: "teen_volunteer", birth: "2010-01-15", age: "17", values: { what_grade_will_you_have_completed_in_june: "11th" } },
];
export default async function (flow) {
  for (const f of forms) {
    for (const vp of ["phone", "desktop"]) {
      const page = await flow.page(vp);
      const tag = uniq("v");
      const person = { first: f.audience === "teen_volunteer" ? "Toby" : "Alex", last: `Vol${tag}`, email: `${tag}@example.test`, birth: f.birth };
      const res = await goto(page, `/register/${f.audience}?camp=${E2E.campSlug}`);
      flow.check(res?.status() === 200, `[${vp}] ${f.audience} loads (${res?.status()})`);
      const p = await pageProblem(page); if (p) flow.fail(`[${vp}] ${f.audience}: ${p}`);
      if (vp === "phone") await flow.shot(page, `${f.audience}-landing`);
      const done = await completeForm(page, flow, { age_you_will_be_at_camp: f.age, ...(f.values ?? {}) }, { person }, { shotEvery: vp === "desktop" });
      flow.check(done.status === 200, `[${vp}] ${f.audience} submit 200 (${done.status} ${done.status !== 200 ? JSON.stringify(done.body).slice(0, 300) : ""})`);
      await flow.shot(page, `${f.audience}-submitted`);
      const row = sql(`select role_applied || '/' || coalesce(status,'') from public.staff_applications where last_name='${person.last}'`);
      flow.check(!!row, `[${vp}] ${f.audience} staff_applications row (${row || "none"})`);
      if (vp === "desktop") flow.note(`${f.audience}: steps ${done.titles.length}: ${done.titles.join(" > ")}`);
      await page.context().close();
    }
  }
}
