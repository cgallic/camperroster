#!/usr/bin/env node
/** Runs e2e flows: node e2e/run.mjs [flowPrefix ...]. Writes .artifacts/results.json. */
import { readdirSync, writeFileSync, existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { runFlow, closeBrowser, OUT } from "./lib.mjs";

const only = process.argv.slice(2);
const dir = new URL(process.env.E2E_FLOWS ?? "./flows/", import.meta.url).pathname;
const files = readdirSync(dir).filter((f) => f.endsWith(".mjs")).sort().filter((f) => !only.length || only.some((o) => f.startsWith(o)));
const resultsFile = path.join(OUT, "results.json");
const all = existsSync(resultsFile) ? JSON.parse(readFileSync(resultsFile, "utf8")) : {};
for (const f of files) {
  const mod = await import(path.join(dir, f));
  const id = f.replace(/\.mjs$/, "");
  all[id] = await runFlow(id, mod.title ?? id, mod.default);
  writeFileSync(resultsFile, JSON.stringify(all, null, 2));
}
await Promise.race([closeBrowser(), new Promise((r) => setTimeout(r, 10000))]);
process.exit(0);
