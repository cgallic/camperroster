/**
 * Shared helpers for the local e2e suite. Plain node + playwright, no test runner.
 * Every page blocks requests that leave localhost, so nothing reaches production
 * services (PostHog, GA, Stripe, Supabase cloud) even if a key leaks into config.
 */
import { mkdirSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { createRequire } from "node:module";
import { E2E } from "./seed.mjs";

// playwright is installed globally in this container (NODE_PATH); require() honours NODE_PATH, import does not.
const { chromium } = createRequire(import.meta.url)("playwright");

export const BASE = process.env.E2E_BASE_URL ?? "http://localhost:3000";
export const OUT = process.env.E2E_OUT ?? new URL("./.artifacts/", import.meta.url).pathname;
export const DB_URL = process.env.DATABASE_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
export const MAILPIT = process.env.E2E_MAILPIT ?? "http://127.0.0.1:54324";
export { E2E };

if (!/127\.0\.0\.1|localhost/.test(BASE) || !/127\.0\.0\.1|localhost/.test(DB_URL)) {
  throw new Error("e2e suite only runs against a local stack");
}

export const VIEWPORTS = {
  phone: { width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
  desktop: { width: 1366, height: 900 },
};

export function sql(query) {
  return execFileSync("psql", [DB_URL, "-v", "ON_ERROR_STOP=1", "-At", "-F", "\t", "-c", query], { encoding: "utf8" }).trim();
}
export function sqlRows(query) {
  const out = sql(query);
  return out ? out.split("\n").map((l) => l.split("\t")) : [];
}
export const campId = () => sql(`select id from public.camps where slug='${E2E.campSlug}'`);

let browser;
export async function getBrowser() {
  // /dev/shm is tiny in containers; long full-page phone screenshots crash Chromium without this.
  if (!browser || !browser.isConnected()) browser = await chromium.launch({ args: ["--disable-dev-shm-usage"] });
  return browser;
}
export async function closeBrowser() {
  await browser?.close();
  browser = undefined;
}

/** A flow-scoped recorder: steps, console errors, failed responses, screenshots. */
export class Flow {
  constructor(id, title) {
    this.id = id;
    this.title = title;
    this.steps = [];
    this.console = [];
    this.network = [];
    this.shots = [];
    this.notes = [];
    this.layout = new Set();
    this.status = "PASS";
    this.dir = path.join(OUT, id);
    mkdirSync(this.dir, { recursive: true });
  }
  async page(viewport = "desktop", { storageState } = {}) {
    const b = await getBrowser();
    const vp = VIEWPORTS[viewport];
    const context = await b.newContext({
      viewport: { width: vp.width, height: vp.height },
      isMobile: vp.isMobile,
      hasTouch: vp.hasTouch,
      deviceScaleFactor: vp.deviceScaleFactor ?? 1,
      acceptDownloads: true,
      storageState,
    });
    await context.route("**/*", (route) => {
      const u = new URL(route.request().url());
      if (["localhost", "127.0.0.1"].includes(u.hostname) || u.protocol === "data:" || u.protocol === "blob:") return route.continue();
      return route.abort();
    });
    // The dev-mode "N" indicator floats bottom-left and swallows taps on phone-width
    // radios. Hide it from screenshots and clicks; error dialogs are still detected.
    await context.addInitScript(() => {
      const hide = () => { const s = document.createElement("style"); s.textContent = "nextjs-portal{display:none!important}"; document.documentElement.appendChild(s); };
      if (document.documentElement) hide(); else document.addEventListener("DOMContentLoaded", hide);
    });
    const page = await context.newPage();
    page.setDefaultTimeout(30000);
    page.__vp = viewport;
    page.on("console", (m) => {
      if (m.type() === "error" || m.type() === "warning") {
        const t = m.text();
        if (/ERR_FAILED|net::ERR_|Download the React DevTools|posthog/i.test(t)) return;
        this.console.push(`[${viewport}] ${m.type()}: ${t.slice(0, 400)}`);
      }
    });
    page.on("pageerror", (e) => this.console.push(`[${viewport}] pageerror: ${String(e).slice(0, 400)}`));
    page.on("response", (r) => {
      const u = r.url();
      if (r.status() >= 400 && u.startsWith(BASE) && !/favicon|_next\/static|__nextjs/.test(u)) {
        this.network.push(`[${viewport}] ${r.request().method()} ${u.replace(BASE, "")} -> ${r.status()}`);
      }
    });
    return page;
  }
  async shot(page, name) {
    const file = path.join(this.dir, `${String(this.shots.length + 1).padStart(2, "0")}-${name}-${page.__vp ?? "x"}.png`);
    await page.waitForTimeout(250);
    const ov = await page.evaluate(() => {
      const w = document.documentElement.clientWidth;
      const sw = document.documentElement.scrollWidth;
      if (sw <= w + 1) return null;
      const wide = [...document.querySelectorAll("body *")].filter((e) => e.getBoundingClientRect().right > w + 1 && e.children.length === 0).slice(0, 2).map((e) => `${e.tagName.toLowerCase()}:"${(e.textContent || "").trim().slice(0, 50)}"`);
      return `${sw}px wide in a ${w}px viewport; widest: ${wide.join(", ")}`;
    }).catch(() => null);
    if (ov) this.layout.add(`[${page.__vp}] ${new URL(page.url()).pathname} horizontal overflow: ${ov}`);
    await page.screenshot({ path: file, fullPage: true }).catch(async () => page.screenshot({ path: file }));
    this.shots.push(path.relative(OUT, file));
    return file;
  }
  ok(msg) {
    this.steps.push(`ok: ${msg}`);
  }
  fail(msg) {
    this.steps.push(`FAIL: ${msg}`);
    this.status = "FAIL";
  }
  warn(msg) {
    this.steps.push(`warn: ${msg}`);
    if (this.status === "PASS") this.status = "PARTIAL";
  }
  note(msg) {
    this.notes.push(msg);
  }
  check(cond, msg) {
    cond ? this.ok(msg) : this.fail(msg);
    return cond;
  }
  result() {
    return { id: this.id, title: this.title, status: this.status, steps: this.steps, console: [...new Set(this.console)], network: [...new Set(this.network)], shots: this.shots, notes: this.notes, layout: [...this.layout] };
  }
}

/** Runs one flow, catching anything thrown as a FAIL with its message. */
export async function runFlow(id, title, fn) {
  const flow = new Flow(id, title);
  const started = Date.now();
  try {
    let timer;
    const limit = Number(process.env.E2E_FLOW_TIMEOUT_MS ?? 900000);
    await Promise.race([fn(flow), new Promise((_, rej) => (timer = setTimeout(() => rej(new Error(`flow watchdog: no finish after ${limit / 1000}s (last step: ${flow.steps.at(-1) ?? "none"})`)), limit)))]);
    clearTimeout(timer);
  } catch (e) {
    flow.fail(`threw: ${String(e?.message ?? e).split("\n").slice(0, 3).join(" | ")}`);
  }
  const r = { ...flow.result(), seconds: Math.round((Date.now() - started) / 1000) };
  writeFileSync(path.join(flow.dir, "result.json"), JSON.stringify(r, null, 2));
  console.log(`${r.status.padEnd(7)} ${id} ${title} (${r.seconds}s)`);
  try { (await import("node:fs")).appendFileSync(path.join(OUT, "progress.log"), `${new Date().toISOString()} ${r.status} ${id} (${r.seconds}s)\n`); } catch {}
  for (const s of r.steps) if (!s.startsWith("ok")) console.log(`        ${s}`);
  return r;
}

const stateCache = {};
/** Signs in through the real /login page and caches the cookies per user. */
export async function login(flow, who = "director", viewport = "desktop") {
  const user = E2E[who];
  if (!stateCache[who]) {
    const page = await flow.page("desktop");
    await page.goto(`${BASE}/login`);
    await page.fill('input[type="email"]', user.email);
    await page.fill('input[type="password"]', user.password);
    await Promise.all([page.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 30000 }), page.click('button[type="submit"]')]);
    stateCache[who] = await page.context().storageState();
    await page.context().close();
  }
  return flow.page(viewport, { storageState: stateCache[who] });
}

export async function goto(page, url) {
  const res = await page.goto(url.startsWith("http") ? url : `${BASE}${url}`, { waitUntil: "domcontentloaded", timeout: 90000 });
  await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => {});
  return res;
}

/** Text of the Next.js error overlay / error boundary, if one is showing. */
export async function pageProblem(page) {
  const txt = await page.locator("body").innerText().catch(() => "");
  const m = txt.match(/(Unhandled Runtime Error[\s\S]{0,300}|Application error[\s\S]{0,200}|Something went wrong[\s\S]{0,200}|This page could not be found|404\s*\|?\s*This page|Internal Server Error)/i);
  const overlay = await page.locator("[data-nextjs-dialog], [data-nextjs-error-overlay-nav]").count().catch(() => 0);
  const overlayText = overlay ? (await page.locator("[data-nextjs-dialog]").first().innerText().catch(() => "")).replace(/\s+/g, " ").slice(0, 300) : "";
  return m ? m[0].replace(/\s+/g, " ").slice(0, 300) : overlay ? `next.js error overlay: ${overlayText}` : null;
}

export const tinyPdf = (() => {
  const p = path.join(OUT, "tiny.pdf");
  mkdirSync(OUT, { recursive: true });
  if (!existsSync(p)) writeFileSync(p, "%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n");
  return p;
})();

let seq = 0;
export const uniq = (prefix) => `${prefix}${Date.now().toString(36)}${(seq++).toString(36)}`;

/**
 * Fills every visible question on the current step of a public form. `values`
 * overrides by field_key (repeat copies use key__n). `ctx` supplies the person.
 */
export async function fillVisibleStep(page, values = {}, ctx = {}) {
  const step = page.locator("form > div.space-y-6 > div:not([hidden])").first();
  const fields = await step.evaluate((root) => {
    const out = [];
    const seen = new Set();
    for (const el of root.querySelectorAll("input, select, textarea")) {
      if (el.offsetParent === null && el.type !== "radio" && el.type !== "checkbox") continue;
      const key = el.id || el.name || (el.placeholder ? `ph:${el.placeholder}` : "");
      if (!key || seen.has(key + el.type)) continue;
      if (el.type === "radio") { if (seen.has(el.name)) continue; seen.add(el.name); }
      seen.add(key + el.type);
      const wrap = el.closest("div");
      const label = (root.querySelector(`label[for="${CSS.escape(el.id)}"]`)?.textContent || el.closest("label")?.textContent || wrap?.parentElement?.querySelector("label")?.textContent || "").trim();
      out.push({ key, id: el.id, name: el.name, tag: el.tagName.toLowerCase(), type: el.type, label, placeholder: el.placeholder || "", options: el.tagName === "SELECT" ? [...el.options].map((o) => o.value).filter(Boolean) : [] });
    }
    return out;
  });
  const who = ctx.person ?? { first: "Pat", last: "Tester", email: "pat@example.test", birth: "1985-04-02" };
  for (const f of fields) {
    const override = values[f.key] ?? values[f.name];
    const lbl = `${f.key} ${f.label}`.toLowerCase();
    const n = Number((f.key.match(/__(\d+)$/) || [])[1] || 1);
    try {
      if (f.tag === "select") {
        const v = override ?? (/camper_count|number_of/.test(lbl) ? String(ctx.campers ?? 1) : /gender/.test(lbl) ? f.options[(n + 1) % f.options.length] : /grade/.test(lbl) ? f.options[Math.min(n + 2, f.options.length - 1)] : f.options[0]);
        const before = await page.locator(`#${cssId(f.id)}`).inputValue();
        if (before && override === undefined) continue;
        await page.selectOption(`#${cssId(f.id)}`, v);
        // the camper count changes the layout; re-read the step afterwards
        if (/camper_count/.test(lbl) && before !== v) return fillVisibleStep(page, values, ctx);
      } else if (f.type === "radio") {
        const radios = step.locator(`input[type=radio][name="${f.name}"]`);
        if (override !== undefined) await step.locator(`input[type=radio][name="${f.name}"][value="${override}"]`).check();
        else await radios.first().check({ timeout: 5000 }).catch(() => radios.first().check({ force: true }));
      } else if (f.type === "checkbox") {
        const box = f.id ? page.locator(`#${cssId(f.id)}`) : step.locator(`input[type=checkbox]`).first();
        if (override !== false) await box.check();
      } else if (f.type === "file") {
        await page.setInputFiles(`#${cssId(f.id)}`, tinyPdf);
      } else if (f.placeholder.startsWith("Or type your full legal name")) {
        const inputs = step.locator('input[placeholder^="Or type your full legal name"]');
        const cnt = await inputs.count();
        for (let i = 0; i < cnt; i++) if (!(await inputs.nth(i).inputValue())) await inputs.nth(i).fill(`${who.first} ${who.last}`);
      } else if (f.id) {
        const cur = await page.locator(`#${cssId(f.id)}`).inputValue().catch(() => "");
        if (cur && override === undefined) continue;
        let v = override;
        if (v === undefined) {
          if (f.type === "email") v = /second.parent/.test(lbl) ? "" : who.email;
          else if (f.type === "tel" || /phone/.test(lbl)) v = /second.parent/.test(lbl) ? "" : "512-555-01" + String(10 + n);
          else if (f.type === "date") v = /camper/.test(lbl) ? `201${5 + n}-05-0${n}` : who.birth;
          else if (f.type === "number") v = /age/.test(lbl) ? String(9 + n) : "1";
          else if (/zip/.test(lbl)) v = "78701";
          else if (/state/.test(lbl)) v = "TX";
          else if (/city/.test(lbl)) v = "Austin";
          else if (/street|address/.test(lbl)) v = "100 Test Lane";
          else if (/second.parent/.test(lbl)) v = "";
          else if (/camper.*first|person's name \(first\)/.test(lbl) && /camper/.test(f.key)) v = `${ctx.camperFirst ?? "Kid"}${n}`;
          else if (/camper.*last/.test(lbl) && /camper/.test(f.key)) v = who.last;
          else if (/first/.test(lbl)) v = /emergency/.test(lbl) ? "Emma" : who.first;
          else if (/last/.test(lbl)) v = /emergency/.test(lbl) ? "Contact" : who.last;
          else if (f.tag === "textarea") v = "None";
          else v = "Test answer";
        }
        if (v !== "") await page.fill(`#${cssId(f.id)}`, String(v));
      }
    } catch (e) {
      ctx.flow?.note?.(`could not fill ${f.key} (${f.type}): ${String(e.message).split("\n")[0]}`);
    }
  }
  return fields;
}
const cssId = (id) => id.replace(/([^a-zA-Z0-9_-])/g, "\\$1").replace(/^(\d)/, "\\3$1 ");

/** Click; if a horizontally overflowing phone layout makes another element intercept the tap, fall back to a DOM click. */
export async function tap(locator) {
  try {
    await locator.click({ timeout: 5000 });
  } catch {
    await locator.evaluate((el) => el.click());
  }
}

/** Walks a multi-step public form to the end. Returns the step titles seen. */
export async function completeForm(page, flow, values, ctx, { shotEvery = true, reloadAtStep = null } = {}) {
  const titles = [];
  for (let guard = 0; guard < 25; guard++) {
    const title = (await page.locator("form h2[aria-live]").first().textContent().catch(() => null)) ?? "single page";
    titles.push(title.trim());
    await fillVisibleStep(page, values, { ...ctx, flow });
    if (shotEvery) await flow.shot(page, `step${guard + 1}`);
    const btn = page.locator('form button[type="submit"]');
    const label = (await btn.textContent())?.trim();
    if (reloadAtStep !== null && guard === reloadAtStep && label === "Save and continue") {
      await tap(btn);
      await page.waitForTimeout(400);
      return { titles, reloadedAfter: title };
    }
    if (label === "Save and continue") {
      await tap(btn);
      await page.waitForTimeout(400);
      const err = await page.locator("form .bg-red-50").textContent().catch(() => null);
      if (err) {
        const fieldErrs = await page.locator("form p[id$='-error']").allTextContents();
        const ids = await page.locator("form p[id$='-error']").evaluateAll((els) => els.map((e) => e.id));
        flow.note(`step "${title}" blocked: ${err} ${ids.join(",")} ${fieldErrs.join("; ")}`);
        // second pass on the same step
        await fillVisibleStep(page, values, { ...ctx, flow });
        await tap(btn);
        await page.waitForTimeout(400);
        if (await page.locator("form .bg-red-50").count()) throw new Error(`stuck on step "${title}": ${ids.join(",")}`);
      }
      continue;
    }
    // last step
    const [resp] = await Promise.all([
      page.waitForResponse((r) => r.url().includes("/api/forms/submit"), { timeout: 20000 }).catch(() => null),
      tap(btn),
    ]);
    let body = resp ? await resp.json().catch(() => ({})) : null;
    if (!resp) {
      const err = await page.locator("form .bg-red-50").textContent().catch(() => null);
      const ids = await page.locator("form p[id$='-error']").evaluateAll((els) => els.map((e) => `${e.id}: ${e.textContent}`));
      body = { clientBlocked: err, fieldErrors: ids };
    }
    await page.waitForTimeout(800);
    return { titles, status: resp?.status(), body };
  }
  throw new Error("form never reached the last step");
}

export async function mailpitMessages() {
  try {
    const r = await fetch(`${MAILPIT}/api/v1/messages?limit=200`);
    const j = await r.json();
    return j.messages ?? [];
  } catch {
    return [];
  }
}

export function readJson(p) {
  return JSON.parse(readFileSync(p, "utf8"));
}
