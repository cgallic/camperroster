#!/usr/bin/env node
/**
 * Extra LOCAL fixtures for the integration-branch flows (PR #47):
 * a past 2026 season with a returning household whose insurance card is on
 * file and approved, so /docs/[token] can offer "Still valid, keep it".
 * Run after e2e/seed.mjs and after the PR's three migrations are applied.
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { E2E } from "./seed.mjs";

export const CARRY = { email: "carry-family@example.test", first: "Corey", last: "Carryover", birth: "2016-05-05", parentFirst: "Cass", parentLast: "Carryover" };

const env = Object.fromEntries(readFileSync(new URL("../.env.local", import.meta.url), "utf8").split("\n").filter((l) => l.includes("=") && !l.startsWith("#")).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)]));
if (!/127\.0\.0\.1|localhost/.test(env.DATABASE_URL)) throw new Error("not local");
const psql = (sql) => execFileSync("psql", [env.DATABASE_URL, "-v", "ON_ERROR_STOP=1", "-q", "-At", "-c", sql], { encoding: "utf8" }).trim();

const cid = psql(`select id from public.camps where slug='${E2E.campSlug}'`);
const s2026 = psql(`insert into public.seasons (camp_id, year, name, forms_due_on, early_rate_ends_on, is_active) values ('${cid}', 2026, 'Summer 2026', '2026-07-01', '2026-04-01', false)
  on conflict (camp_id, year) do update set name = excluded.name returning id`);
let fam = psql(`select family_id from public.guardians where camp_id='${cid}' and lower(email)='${CARRY.email}' limit 1`);
if (!fam) {
  fam = psql(`insert into public.families (camp_id, household_name, city, state, zip) values ('${cid}', 'Carryover household', 'Austin', 'TX', '78701') returning id`);
  const g = psql(`insert into public.guardians (camp_id, family_id, first_name, last_name, email, phone, relationship, address_line1, city, state, zip)
    values ('${cid}', '${fam}', '${CARRY.parentFirst}', '${CARRY.parentLast}', '${CARRY.email}', '512-555-0199', 'Parent / Guardian', '1 Old Rd', 'Austin', 'TX', '78701') returning id`);
  const c = psql(`insert into public.campers (camp_id, family_id, guardian_id, legal_first_name, legal_last_name, birth_date, gender, grade_entering)
    values ('${cid}', '${fam}', '${g}', '${CARRY.first}', '${CARRY.last}', '${CARRY.birth}', 'male', 4) returning id`);
  const dt = psql(`select id from public.document_types where camp_id='${cid}' and code='camper_insurance'`);
  psql(`insert into public.document_records (camp_id, season_id, document_type_id, camper_id, status, file_path, file_content_type, updated_at)
    values ('${cid}', '${s2026}', '${dt}', '${c}', 'approved', '${cid}/e2e/insurance-2026.pdf', 'application/pdf', now() - interval '200 days')`);
}
console.log(JSON.stringify({ campId: cid, season2026: s2026, family: fam }));
