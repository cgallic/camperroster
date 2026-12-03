#!/usr/bin/env node
/**
 * Seeds a LOCAL test camp shaped like Camp Hope for the e2e suite.
 *
 *   node e2e/seed.mjs            # reads .env.local
 *
 * Refuses to run unless NEXT_PUBLIC_SUPABASE_URL and DATABASE_URL point at
 * 127.0.0.1/localhost. It reuses the repo's own Camp Hope seeds
 * (supabase/seed/camp_defaults.sql, camp-hope-pricing.sql, camp-hope-forms.sql)
 * with the camp slug swapped to the test slug, then:
 *   - publishes version 1 of each of the 5 forms (the shipped seed leaves them
 *     unpublished for a director to review)
 *   - moves each registration window's opens_at to yesterday (the shipped seed
 *     opens Feb 15 / Mar 15 2027, so on today's date every form is closed)
 *
 * Test-only credentials live here and nowhere else.
 */
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { createClient } from "@supabase/supabase-js";

export const E2E = {
  campSlug: "hope-e2e",
  campName: "Camp Hope (local e2e)",
  director: { email: "director@hope-e2e.local", password: "e2e-Director-pass-1", name: "Dana Director" },
  registrar: { email: "registrar@hope-e2e.local", password: "e2e-Registrar-pass-1", name: "Riley Registrar" },
  nurse: { email: "nurse@hope-e2e.local", password: "e2e-Nurse-pass-1", name: "Nora Nurse" },
  counselor: { email: "counselor@hope-e2e.local", password: "e2e-Counselor-pass-1", name: "Cory Counselor" },
};

function loadEnv(path = new URL("../.env.local", import.meta.url)) {
  const out = {};
  for (const raw of readFileSync(path, "utf8").split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const i = line.indexOf("=");
    out[line.slice(0, i)] = line.slice(i + 1);
  }
  return out;
}

const isLocal = (u) => /^(https?|postgres(ql)?):\/\/([^@/]*@)?(127\.0\.0\.1|localhost)(:\d+)?(\/|$)/.test(u ?? "");

async function main() {
  const env = { ...loadEnv(), ...process.env };
  if (!isLocal(env.NEXT_PUBLIC_SUPABASE_URL) || !isLocal(env.DATABASE_URL)) {
    throw new Error("Refusing to seed: Supabase URL / DATABASE_URL are not local.");
  }
  const db = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
  const psql = (sql) => execFileSync("psql", [env.DATABASE_URL, "-v", "ON_ERROR_STOP=1", "-q", "-At", "-c", sql], { encoding: "utf8" });
  const psqlFile = (file) => {
    const sql = readFileSync(new URL(`../supabase/seed/${file}`, import.meta.url), "utf8").replaceAll("'camphope'", `'${E2E.campSlug}'`);
    execFileSync("psql", [env.DATABASE_URL, "-v", "ON_ERROR_STOP=1", "-q"], { input: sql, encoding: "utf8", stdio: ["pipe", "inherit", "inherit"] });
  };

  // Users ------------------------------------------------------------------
  const ids = {};
  const { data: list } = await db.auth.admin.listUsers({ perPage: 1000 });
  for (const [role, u] of Object.entries(E2E)) {
    if (typeof u !== "object") continue;
    const existing = list.users.find((x) => x.email === u.email);
    if (existing) {
      await db.auth.admin.updateUserById(existing.id, { password: u.password, email_confirm: true });
      ids[role] = existing.id;
    } else {
      const { data, error } = await db.auth.admin.createUser({ email: u.email, password: u.password, email_confirm: true, user_metadata: { full_name: u.name } });
      if (error) throw error;
      ids[role] = data.user.id;
    }
  }

  // Camp -------------------------------------------------------------------
  const campId = psql(`
    insert into public.camps (name, slug, director_name, director_email, location)
    values ('${E2E.campName}', '${E2E.campSlug}', '${E2E.director.name}', '${E2E.director.email}', 'Localhost, TX')
    on conflict (slug) do update set name = excluded.name
    returning id;`).trim();

  for (const role of ["director", "registrar", "nurse", "counselor"]) {
    psql(`insert into public.camp_members (camp_id, user_id, role) values ('${campId}', '${ids[role]}', '${role}')
          on conflict (camp_id, user_id) do update set role = excluded.role;`);
  }

  // Session (camp_defaults.sql builds cabins from the camp's active session) --
  psql(`insert into public.camp_sessions (camp_id, name, start_date, end_date, min_grade, max_grade, capacity, price_cents, deposit_cents, is_active)
        select '${campId}', 'Summer 2027 - Week 1', '2027-06-20', '2027-06-26', 3, 8, 96, 62500, 0, true
        where not exists (select 1 from public.camp_sessions where camp_id = '${campId}');`);

  psqlFile("camp_defaults.sql");
  psqlFile("camp-hope-pricing.sql");
  psqlFile("camp-hope-forms.sql");

  // Make the windows open today and publish v1 of each form -----------------
  psql(`update public.registration_periods set opens_at = now() - interval '1 day'
        where camp_id = '${campId}' and opens_at > now();`);
  psql(`update public.form_definitions fd set published_at = now()
        where fd.camp_id = '${campId}' and fd.version = 1 and fd.published_at is null
          and not exists (select 1 from public.form_definitions o where o.period_id = fd.period_id and o.published_at is not null);`);
  // One small cabin so placement reaches the waitlist quickly.
  psql(`update public.cabins set capacity = 1 where camp_id = '${campId}' and min_grade = 5 and gender = 'female';`);

  const summary = psql(`select string_agg(rp.audience || ':' || coalesce(fd.version::text,'-') || ':' || (fd.published_at is not null)::text || ':' ||
        (select count(*) from public.form_fields ff where ff.form_id = fd.id), ', ')
     from public.registration_periods rp left join public.form_definitions fd on fd.period_id = rp.id where rp.camp_id = '${campId}';`);
  const cabins = psql(`select count(*) from public.cabins where camp_id = '${campId}';`).trim();
  const tiers = psql(`select count(*) from public.pricing_tiers where camp_id = '${campId}';`).trim();
  console.log(JSON.stringify({ campId, campSlug: E2E.campSlug, users: ids, forms: summary.trim(), cabins, pricingTiers: tiers }, null, 2));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
