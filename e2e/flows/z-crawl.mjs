import { goto, login, pageProblem } from "../lib.mjs";
export const title = "Smoke crawl: every staff page for each role at both widths";
const PAGES = ["/admin", "/admin/intake", "/admin/forms", "/admin/cabins", "/admin/cabins/waitlist", "/admin/returning", "/admin/history", "/admin/finance", "/admin/documents", "/admin/exports", "/admin/mail", "/admin/mail/templates", "/admin/bunk-notes", "/admin/checkin", "/admin/meetings", "/admin/staff", "/admin/activity", "/admin/settings", "/admin/settings/messages", "/admin/import", "/nurse/emar", "/counselor", "/canteen/pos", "/billing"];
export default async function (flow) {
  for (const who of ["director", "registrar"]) {
    for (const vp of ["desktop", "phone"]) {
      const page = await login(flow, who, vp);
      for (const path of PAGES) {
        const res = await goto(page, path).catch((e) => ({ status: () => `ERR ${e.message.split("\n")[0]}` }));
        const status = res?.status();
        const final = new URL(page.url()).pathname;
        const prob = await pageProblem(page);
        const tag = `${who}/${vp} ${path}`;
        if (status >= 500 || String(status).startsWith("ERR") || prob) flow.fail(`${tag} -> ${status} ${prob ?? ""}`);
        else flow.ok(`${tag} -> ${status}${final !== path ? ` (redirect ${final})` : ""}`);
        if (vp === "phone" || who === "director") await flow.shot(page, `${who}${path.replace(/\//g, "_")}`);
      }
      await page.context().close();
    }
  }
}
