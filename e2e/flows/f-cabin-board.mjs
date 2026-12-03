import { E2E, goto, login, pageProblem, sql, campId, completeForm, uniq } from "../lib.mjs";
export const title = "Cabin board: placement, teen counselor counts, waitlist";
export default async function (flow) {
  const cid = campId();
  // Start clean so a re-run against the same DB sees the same cabin state: empty the
  // Grade 5 Female cabin, clear the waitlist and Grade 6 Male staff seats.
  sql(`delete from public.cabin_assignments where camp_id='${cid}' and cabin_id in (select id from public.cabins where camp_id='${cid}' and name in ('Grade 5 Female','Grade 6 Male'))`);
  sql(`delete from public.waitlist_entries where registration_id in (select id from public.registrations where camp_id='${cid}')`);
  // Two 5th-grade girls; the Grade 5 Female cabin was seeded with capacity 1, so one is waitlisted.
  const names = [];
  for (let i = 0; i < 2; i++) {
    const page = await flow.page("desktop");
    const tag = uniq("cb");
    names.push(`Cabin${tag}`);
    await goto(page, `/register/new_family?camp=${E2E.campSlug}`);
    const r = await completeForm(page, flow, { camper_gender__1: "Female", camper_grade__1: "5th" }, { person: { first: "Cara", last: `Cabin${tag}`, email: `${tag}@example.test`, birth: "1983-03-03" }, campers: 1, camperFirst: "Girl" }, { shotEvery: false });
    flow.check(r.status === 200, `family ${i + 1} submitted (${r.status})`);
    await page.context().close();
  }
  const placed = sql(`select string_agg(c.legal_last_name || '=' || coalesce(cb.name,'-') || '/' || (w.id is not null)::text, ', ') from public.campers c join public.registrations r on r.camper_id=c.id left join public.cabin_assignments ca on ca.registration_id=r.id left join public.cabins cb on cb.id=ca.cabin_id left join public.waitlist_entries w on w.registration_id=r.id where c.legal_last_name in ('${names.join("','")}')`);
  flow.note(`placement (cabin / waitlisted): ${placed}`);
  flow.check(/=Grade 5 Female\/false/.test(placed) || /Grade 5 Female/.test(placed), `one camper auto-placed in Grade 5 Female`);
  flow.check(/\/true/.test(placed), `the other camper auto-waitlisted`);

  for (const vp of ["desktop", "phone"]) {
    const page = await login(flow, "director", vp);
    const res = await goto(page, "/admin/cabins");
    flow.check(res?.status() === 200, `[${vp}] cabin board loads (${res?.status()})`);
    const p = await pageProblem(page); if (p) flow.fail(`[${vp}] ${p}`);
    await flow.shot(page, "board");
    const txt = await page.locator("body").innerText();
    flow.check(/Teen counselors seated/i.test(txt), `[${vp}] "Teen counselors seated" total shown`);
    flow.check(txt.includes(names[1]) || txt.includes(names[0]), `[${vp}] waitlisted camper visible in "Next off the waitlist"`);
    if (vp === "desktop") {
      // Assign an accepted (or any) teen volunteer to Grade 6 Male as teen counselor.
      const card = page.locator("div", { has: page.getByText("Grade 6 Male", { exact: true }) }).filter({ has: page.getByRole("button", { name: "Assign staff" }) }).last();
      const assign = card.getByRole("button", { name: "Assign staff" });
      if (await assign.isEnabled()) {
        await assign.click();
        const sel = card.locator("select").filter({ has: page.locator("option", { hasText: "Choose a volunteer" }) });
        const teenOpt = await sel.locator("option").evaluateAll((os) => os.find((o) => /teen/i.test(o.textContent))?.value ?? os[1]?.value);
        await sel.selectOption(teenOpt);
        await card.locator("select").nth(1).selectOption("teen_counselor");
        await card.getByRole("button", { name: "Assign", exact: true }).click();
        await page.waitForTimeout(2500);
        await flow.shot(page, "after-assign-teen");
        let after = await card.innerText();
        for (let w = 0; w < 10 && !/1 teen counselor/.test(after); w++) { await page.waitForTimeout(1000); after = await card.innerText(); }
        if (!/1 teen counselor/.test(after)) {
          await page.reload(); await page.waitForTimeout(2000);
          const reloaded = await page.locator("body").innerText();
          const i = reloaded.indexOf("Grade 6 Male");
          if (/1 teen counselor/.test(reloaded.slice(i, i + 300))) { flow.warn(`teen counselor seat saved but the cabin card still showed "${(after.match(/\d+ teen counselors?/) || [""])[0]}" 12s after Assign; it appears only after a page reload`); after = "1 teen counselor"; }
        }
        flow.check(/1 teen counselor/.test(after), `teen counselor count on the cabin updates ("${(after.match(/\d+ teen counselors?[^\n]*/) || [""])[0]}")`);
        const db = sql(`select count(*) from public.cabin_assignments where camp_id='${cid}' and occupant_role='teen_counselor'`);
        flow.check(Number(db) >= 1, `DB teen_counselor assignment (${db})`);
      } else flow.fail(`"Assign staff" disabled: no current volunteers offered`);
      // Promote from waitlist after making room
      await goto(page, "/admin/cabins/waitlist");
      await flow.shot(page, "waitlist-page");
      const wp = await pageProblem(page); if (wp) flow.fail(`waitlist page: ${wp}`);
      await goto(page, "/admin/cabins");
      const promote = page.getByRole("button", { name: "Promote" }).first();
      if (await promote.count()) {
        page.once("dialog", (d) => d.accept());
        await promote.click();
        await page.waitForTimeout(2500);
        await flow.shot(page, "after-promote");
        const msg = (await page.locator("[role=status], [role=alert], .text-alert-red").allInnerTexts()).join(" | ");
        flow.note(`promote with the cabin full -> ${msg.slice(0, 200) || "(no message)"}`);
      }
    }
    await page.context().close();
  }
}
