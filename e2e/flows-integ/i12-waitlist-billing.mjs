import { E2E, goto, login, sql, campId, completeForm, uniq, tap, pageProblem } from "../lib.mjs";
export const title = "FIX: waitlisted and not-accepted campers are not billed; re-priced on promote and on Accept / Not accepted";

const dollars = (c) => `$${(Number(c) / 100).toFixed(2)}`;

export default async function (flow) {
  const cid = campId();
  const cabinId = (name) => sql(`select id from public.cabins where camp_id='${cid}' and name='${name}'`);
  const capOf = (name) => Number(sql(`select capacity from public.cabins where id='${cabinId(name)}'`));
  const setCap = (name, n) => sql(`update public.cabins set capacity = ${n} where id='${cabinId(name)}'`);
  const familyOf = (last) => sql(`select c.family_id from public.campers c where c.camp_id='${cid}' and c.legal_last_name='${last}' limit 1`);
  const invoice = (fam) => {
    const [count, tier, total, season] = sql(`select camper_count, tier_cents, total_due_cents, season_id from public.family_invoices where family_id='${fam}'`).split("\t");
    return { count: Number(count), tier: Number(tier), total: Number(total), season };
  };
  // The tier the database charges for n campers today (early or regular rate, whichever applies).
  const tierFor = (season, n) => Number(sql(`select public.family_tuition_cents('${season}', ${n}, current_date)`));
  const regOf = (last, first) => sql(`select r.id from public.registrations r join public.campers c on c.id=r.camper_id where c.legal_last_name='${last}'${first ? ` and c.legal_first_name like '${first}%'` : ""} limit 1`);
  const placement = (regId) => sql(`select coalesce(r.status,'') || '|' || (select count(*) from public.cabin_assignments ca where ca.registration_id=r.id) || '|' || coalesce((select string_agg(w.status, ',') from public.waitlist_entries w where w.registration_id=r.id),'-') from public.registrations r where r.id='${regId}'`);
  const receiptFor = (email) => sql(`select body from public.outgoing_messages where camp_id='${cid}' and recipients::text ilike '%${email}%' and source_view='form_submission' and audience_label='Form confirmation' order by created_at desc limit 1`);

  const caps = { "Grade 5 Female": capOf("Grade 5 Female"), "Grade 3 Male": capOf("Grade 3 Male") };
  flow.note(`original capacities: ${JSON.stringify(caps)}`);
  try {
    // No bed for a 5th-grade girl while the families sign up.
    setCap("Grade 5 Female", 0);

    // ── 1. Two campers: one placed (4th-grade boy), one waitlisted (5th-grade girl).
    const page = await flow.page("desktop");
    const tag = uniq("wb");
    const lastMixed = `Mix${tag}`;
    const emailMixed = `${tag}@example.test`;
    await goto(page, `/register/new_family?camp=${E2E.campSlug}`);
    const r1 = await completeForm(page, flow,
      { camper_gender__1: "Male", camper_grade__1: "4th", camper_gender__2: "Female", camper_grade__2: "5th" },
      { person: { first: "Mona", last: lastMixed, email: emailMixed, birth: "1981-02-02" }, campers: 2, camperFirst: "Kid" },
      { shotEvery: false });
    flow.check(r1.status === 200, `1: two-camper family submitted (${r1.status})`);
    flow.check(Array.isArray(r1.body?.waitlisted_campers) && r1.body.waitlisted_campers.length === 1 && r1.body?.everyone_waitlisted === false, `1: response has exactly one waitlisted camper (${JSON.stringify(r1.body?.waitlisted_campers)})`);
    await page.waitForTimeout(800);
    await flow.shot(page, "1-thank-you-mixed");
    const t1 = await page.locator("body").innerText();
    flow.check(/Tuition for 1 camper\b/.test(t1), `1: thank-you page says "Tuition for 1 camper" (${(t1.match(/Tuition for [^\n]*/) || ["none"])[0]})`);
    await page.context().close();
    const famMixed = familyOf(lastMixed);
    const regPlaced = regOf(lastMixed, "Kid1");
    const regWait = regOf(lastMixed, "Kid2");
    flow.note(`1: placement placed=${placement(regPlaced)} waitlisted=${placement(regWait)}`);
    const inv1 = invoice(famMixed);
    const tier1 = tierFor(inv1.season, 1);
    const tier2 = tierFor(inv1.season, 2);
    flow.note(`1: invoice camper_count=${inv1.count} tier=${dollars(inv1.tier)} total_due=${dollars(inv1.total)}; 1-camper tier=${dollars(tier1)}, 2-camper tier=${dollars(tier2)}`);
    flow.check(inv1.count === 1, `1: family_invoices.camper_count = 1 (${inv1.count})`);
    flow.check(inv1.total === tier1, `1: total_due ${dollars(inv1.total)} = 1-camper tier ${dollars(tier1)}`);
    const rec1 = receiptFor(emailMixed);
    flow.note(`1: receipt: ${rec1.replace(/\s+/g, " ").slice(0, 500)}`);
    flow.check(/The tuition below is only for campers with a spot\./.test(rec1), `1: receipt says the tuition is only for campers with a spot`);
    flow.check(rec1.includes(`Tuition due: ${dollars(tier1).replace(/\.00$/, "")}`) || rec1.includes(`Tuition due: ${dollars(tier1)}`), `1: receipt "Tuition due" is the 1-camper amount (${(rec1.match(/Tuition due: [^\n]*/) || ["none"])[0]})`);

    // ── 2. A family whose only camper is waitlisted: invoice 0, no pay line.
    const page2 = await flow.page("phone");
    const tag2 = uniq("wo");
    const lastOnly = `Only${tag2}`;
    const emailOnly = `${tag2}@example.test`;
    await goto(page2, `/register/new_family?camp=${E2E.campSlug}`);
    const r2 = await completeForm(page2, flow, { camper_gender__1: "Female", camper_grade__1: "5th" },
      { person: { first: "Olive", last: lastOnly, email: emailOnly, birth: "1982-03-03" }, campers: 1, camperFirst: "Wynn" }, { shotEvery: false });
    flow.check(r2.status === 200 && r2.body?.everyone_waitlisted === true, `2: waitlist-only family submitted and everyone waitlisted (${r2.status})`);
    flow.check(!r2.body?.billing?.payPath, `2: response has no pay link (billing.payPath=${r2.body?.billing?.payPath ?? null}, totalDueCents=${r2.body?.billing?.totalDueCents})`);
    await page2.waitForTimeout(800);
    await flow.shot(page2, "2-thank-you-waitlist-only");
    const t2 = await page2.locator("body").innerText();
    flow.check(!/Tuition for \d+ camper/.test(t2) && /don't need to pay anything yet/.test(t2), `2: thank-you page asks for no tuition`);
    await page2.context().close();
    const inv2 = invoice(familyOf(lastOnly));
    flow.note(`2: invoice camper_count=${inv2.count} tier=${dollars(inv2.tier)} total_due=${dollars(inv2.total)}`);
    flow.check(inv2.count === 0 && inv2.total === 0, `2: invoice camper_count 0 and total_due $0.00 (${inv2.count}, ${dollars(inv2.total)})`);
    const rec2 = receiptFor(emailOnly);
    flow.check(!/Tuition due/.test(rec2) && !/pay online/.test(rec2), `2: receipt has no "Tuition due" or pay line`);
    const sched2 = sql(`select count(*) || '/' || coalesce(sum(amount_cents),0) from public.payment_schedule_items where invoice_id=(select id from public.family_invoices where family_id='${familyOf(lastOnly)}')`);
    flow.note(`2: payment schedule items count/sum: ${sched2}`);

    // ── 3. Raise the cap, promote the waitlisted sibling on the cabin board waitlist page.
    setCap("Grade 5 Female", 200);
    const entryId = sql(`select id from public.waitlist_entries where registration_id='${regWait}'`);
    const dpage = await login(flow, "director", "desktop");
    await goto(dpage, "/admin/cabins/waitlist");
    const wp = await pageProblem(dpage); if (wp) flow.fail(`waitlist page: ${wp}`);
    const camperName = sql(`select c.legal_first_name || ' ' || c.legal_last_name from public.campers c join public.registrations r on r.camper_id=c.id where r.id='${regWait}'`);
    const row = dpage.locator("tr, li, [role=row], div.rounded-xl, article").filter({ hasText: camperName }).filter({ has: dpage.getByRole("button", { name: "Promote" }) }).last();
    flow.check((await row.count()) > 0, `3: waitlisted camper "${camperName}" listed with a Promote button`);
    await row.scrollIntoViewIfNeeded().catch(() => {});
    await flow.shot(dpage, "3-waitlist-before-promote");
    const [presp] = await Promise.all([
      dpage.waitForResponse((r) => r.url().includes("/api/cabins/waitlist/promote"), { timeout: 20000 }).catch(() => null),
      tap(row.getByRole("button", { name: "Promote" }).first()),
    ]);
    const pbody = presp ? await presp.json().catch(() => ({})) : null;
    flow.check(presp?.status() === 200 && pbody?.promoted === true, `3: promote via UI succeeded (${presp?.status()} ${JSON.stringify(pbody)})`);
    await dpage.waitForTimeout(1500);
    await flow.shot(dpage, "3-waitlist-after-promote");
    await dpage.context().close();
    flow.note(`3: placement after promote: ${placement(regWait)}`);
    const inv3 = invoice(famMixed);
    flow.note(`3: invoice camper_count=${inv3.count} tier=${dollars(inv3.tier)} total_due=${dollars(inv3.total)}`);
    flow.check(inv3.count === 2, `3: camper_count re-priced to 2 (${inv3.count})`);
    flow.check(inv3.total === tier2, `3: total_due ${dollars(inv3.total)} = 2-camper family tier ${dollars(tier2)}`);

    // ── 4. Held (flagged) campers: Not accepted excludes; Accept includes; Accept onto a full cabin waitlists and excludes.
    const held = [];
    for (const label of ["N", "A", "W"]) {
      const hp = await flow.page("phone");
      const htag = uniq("hb");
      const last = `HeldBill${label}${htag}`;
      await goto(hp, `/register/new_family?camp=${E2E.campSlug}`);
      const r = await completeForm(hp, flow, { photo_release_consent: "No, I do not consent", camper_gender__1: "Male", camper_grade__1: "3rd" },
        { person: { first: "Hank", last, email: `${htag}@example.test`, birth: "1980-01-01" }, campers: 1, camperFirst: "Hold" }, { shotEvery: false });
      flow.check(r.status === 200, `4${label}: flagged family submitted (${r.status})`);
      await hp.context().close();
      const reg = regOf(last);
      const rs = sql(`select coalesce(review_status,'null') from public.registrations where id='${reg}'`);
      if (rs !== "needs_review") {
        flow.note(`4${label}: submit did not hold the camper (review_status=${rs}); simulating the held state by SQL as i1 does`);
        sql(`delete from public.cabin_assignments where registration_id='${reg}'`);
        sql(`delete from public.waitlist_entries where registration_id='${reg}'`);
        sql(`update public.registrations set review_status='needs_review' where id='${reg}'`);
      }
      const fam = familyOf(last);
      const before = invoice(fam);
      flow.note(`4${label}: held invoice camper_count=${before.count} total_due=${dollars(before.total)} placement=${placement(reg)}`);
      held.push({ label, last, reg, fam });
    }
    for (const { label, last, reg, fam } of held) {
      const decision = label === "N" ? "Not accepted" : "Accept";
      if (label === "W") setCap("Grade 3 Male", 0);
      const page4 = await login(flow, "director", label === "A" ? "phone" : "desktop");
      await goto(page4, "/admin/intake");
      await page4.getByPlaceholder(/Search name/).fill(last);
      await page4.waitForTimeout(600);
      await page4.locator("button:visible", { hasText: new RegExp(`^${decision}$`) }).first().click();
      await page4.waitForTimeout(800);
      await tap(page4.getByRole("dialog").locator("button:visible", { hasText: decision === "Accept" ? /^Accept$/ : /^Mark not accepted$/ }).last());
      await page4.waitForTimeout(2500);
      await flow.shot(page4, `4${label}-after-${decision.replace(/ /g, "-")}`);
      await page4.context().close();
      if (label === "W") setCap("Grade 3 Male", caps["Grade 3 Male"]);
      const p = placement(reg);
      const inv = invoice(fam);
      flow.note(`4${label}: after ${decision}: placement=${p} invoice camper_count=${inv.count} total_due=${dollars(inv.total)}`);
      if (label === "N") {
        flow.check(p.startsWith("not_accepted|"), `4N: registration not_accepted (${p})`);
        flow.check(inv.count === 0 && inv.total === 0, `4N: Not accepted -> invoice excludes the camper (count ${inv.count}, ${dollars(inv.total)})`);
      } else if (label === "A") {
        flow.check(p.split("|")[1] === "1", `4A: Accept placed the camper in a cabin (${p})`);
        flow.check(inv.count === 1 && inv.total === tierFor(inv.season, 1), `4A: Accept -> invoice includes the camper (count ${inv.count}, ${dollars(inv.total)} vs tier ${dollars(tierFor(inv.season, 1))})`);
      } else {
        flow.check(p.split("|")[2] === "waiting", `4W: Accept with no bed puts the camper on the waitlist (${p})`);
        flow.check(inv.count === 0 && inv.total === 0, `4W: accepted onto the waitlist -> invoice excludes the camper (count ${inv.count}, ${dollars(inv.total)})`);
      }
    }
  } finally {
    setCap("Grade 5 Female", caps["Grade 5 Female"] || 1);
    setCap("Grade 3 Male", caps["Grade 3 Male"] || 12);
    flow.note(`capacities restored: Grade 5 Female=${capOf("Grade 5 Female")}, Grade 3 Male=${capOf("Grade 3 Male")}`);
  }
}
