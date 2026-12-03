import { E2E, BASE, goto, sql, campId, completeForm, uniq, mailpitMessages, MAILPIT } from "../lib.mjs";
export const title = "FIX: a family from a public form signs in to the portal with an emailed link";
export default async function (flow) {
  const cid = campId();
  const pg = await flow.page("desktop");
  const tag = uniq("ml");
  const email = `${tag}@example.test`;
  await goto(pg, `/register/new_family?camp=${E2E.campSlug}`);
  const r = await completeForm(pg, flow, {}, { person: { first: "Mara", last: `Link${tag}`, email, birth: "1980-01-01" }, campers: 1, camperFirst: "Lin" }, { shotEvery: false });
  flow.check(r.status === 200, `family submitted (${r.status})`);
  await pg.context().close();

  for (const [vp, address, expectLink] of [["phone", email, true], ["desktop", `nobody-${tag}@example.test`, false]]) {
    const page = await flow.page(vp);
    await goto(page, "/login?next=/portal");
    await page.fill('input[type="email"]', address);
    await page.getByRole("button", { name: "Email me a sign-in link" }).click();
    await page.getByText(/we just emailed a sign-in link/i).waitFor({ timeout: 30000 }).catch(() => {});
    await flow.shot(page, `link-requested-${expectLink ? "family" : "unknown"}`);
    const t = await page.locator("body").innerText();
    flow.check(/we just emailed a sign-in link/i.test(t), `[${vp}] same confirmation shown (${expectLink ? "family on file" : "unknown address"})`);
    let link = null;
    for (let i = 0; i < 10 && !link; i++) {
      const msgs = (await mailpitMessages()).filter((m) => (m.To ?? []).some((x) => x.Address === address));
      if (msgs[0]) {
        const full = await (await fetch(`${MAILPIT}/api/v1/message/${msgs[0].ID}`)).json();
        link = ((full.HTML || full.Text || "").match(/https?:\/\/[^"'\s<>]+verify[^"'\s<>]+/) || [])[0]?.replace(/&amp;/g, "&") ?? null;
      }
      if (!link) await page.waitForTimeout(1000);
    }
    if (!expectLink) {
      flow.check(!link, `[${vp}] no email sent to an address that is not on file`);
      await page.context().close();
      continue;
    }
    flow.check(Boolean(link), `[${vp}] sign-in email delivered to the family`);
    if (link) {
      await page.goto(link, { waitUntil: "domcontentloaded" }).catch(() => {});
      await page.waitForTimeout(4000);
      flow.note(`[${vp}] landed on ${page.url().replace(BASE, "")}`);
      await flow.shot(page, "portal-after-link");
      const body = await page.locator("body").innerText();
      flow.check(page.url().includes("/portal") && /Lin/.test(body), `[${vp}] signed in and the portal lists the camper`);
      flow.check(!/Pay securely/.test(body), `[${vp}] no "Pay securely" button while online payment is off`);
    }
    await page.context().close();
  }
}
