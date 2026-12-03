#!/usr/bin/env node
/**
 * Turns .artifacts/results.json into a markdown table of every flow with its
 * failing steps, console/network errors, layout overflow and screenshot paths.
 *   node e2e/report.mjs <results.json> <title> > report-section.md
 */
import { readFileSync } from "node:fs";

const [file, title = "Results"] = process.argv.slice(2);
const results = JSON.parse(readFileSync(file, "utf8"));
const rows = Object.values(results).sort((a, b) => a.id.localeCompare(b.id));
const esc = (s) => String(s).replace(/\|/g, "\\|").replace(/\n/g, " ");
const out = [`## ${title}`, "", "| Flow | Result | First problem |", "|---|---|---|"];
for (const r of rows) {
  const firstBad = r.steps.find((s) => !s.startsWith("ok")) ?? "";
  out.push(`| ${esc(r.id)}: ${esc(r.title)} | **${r.status}** | ${esc(firstBad.slice(0, 220))} |`);
}
out.push("");
for (const r of rows) {
  out.push(`### ${r.id}: ${r.title} — ${r.status} (${r.seconds}s)`, "");
  for (const s of r.steps) out.push(`- ${s.startsWith("ok") ? "" : "**"}${esc(s.slice(0, 400))}${s.startsWith("ok") ? "" : "**"}`);
  if (r.notes?.length) { out.push("", "Notes:"); for (const n of r.notes) out.push(`- ${esc(n.slice(0, 400))}`); }
  if (r.layout?.length) { out.push("", "Layout (phone overflow):"); for (const n of r.layout) out.push(`- ${esc(n)}`); }
  if (r.console?.length) { out.push("", "Browser console:"); for (const n of r.console.slice(0, 8)) out.push(`- \`${esc(n.slice(0, 300))}\``); }
  if (r.network?.length) { out.push("", "HTTP errors:"); for (const n of r.network.slice(0, 8)) out.push(`- \`${esc(n)}\``); }
  if (r.shots?.length) { out.push("", "Screenshots:"); out.push(r.shots.map((s) => `\`${s}\``).join(", ")); }
  out.push("");
}
process.stdout.write(out.join("\n"));
