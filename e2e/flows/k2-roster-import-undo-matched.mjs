import { goto, login, sql, campId } from "../lib.mjs";
import { mkdirSync, writeFileSync } from "node:fs";

export const title = "Roster import Undo puts back details filled in on people already on file";

const lastSummer = () => (new Date().getMonth() >= 7 ? new Date().getFullYear() : new Date().getFullYear() - 1);

function csv(rows) {
  const header = "Camper First Name,Camper Last Name,Nickname,Birth Date,Gender,Grade,Parent First Name,Parent Last Name,Parent Email,Parent Phone,Allergies";
  return [header, ...rows].join("\n");
}

async function importFile(page, flow, path, campers, shot) {
  await goto(page, "/admin/import");
  await page.locator('input[type="file"]').setInputFiles(path);
  await page.getByRole("button", { name: new RegExp(`^Check ${campers} campers?$`) }).click();
  await page.getByText("Campers to import").waitFor({ timeout: 20000 });
  await flow.shot(page, `${shot}-check`);
  const text = await page.locator("main").innerText();
  flow.check(/Undo removes the families and campers this import added and puts back any blank details/.test(text), `${shot}: Undo scope shown before Import`);
  await page.getByRole("button", { name: new RegExp(`^Import ${campers} campers?$`) }).click();
  await page.getByText("Your roster is in").waitFor({ timeout: 30000 });
  await flow.shot(page, `${shot}-done`);
}

async function undoNewest(page, flow, shot) {
  await goto(page, "/admin/import");
  await page.locator("section", { hasText: "Past imports" }).locator("li").first().getByRole("button", { name: "Undo" }).click();
  await page.getByText(/Removed \d+ campers?|Put back \d+ details?/).waitFor({ timeout: 20000 });
  const msg = await page.getByText(/Removed \d+ campers?|Put back \d+ details?/).innerText();
  await flow.shot(page, `${shot}-undone`);
  return msg;
}

export default async function (flow) {
  const cid = campId();
  const year = lastSummer();
  mkdirSync(flow.dir, { recursive: true });
  // Fresh fictional people each run.
  sql(`delete from public.campers where camp_id='${cid}' and legal_last_name in ('Matchley','Newcomb');
       delete from public.guardians where camp_id='${cid}' and email in ('kit.matchley@example.com','ned.newcomb@example.com');
       delete from public.families where camp_id='${cid}' and household_name in ('Matchley household','Newcomb family');`);
  sql(`with f as (insert into public.families (camp_id, household_name) values ('${cid}', 'Matchley household') returning id),
        g as (insert into public.guardians (camp_id, family_id, first_name, last_name, email, phone, relationship, address_line1, city, state, zip)
              select '${cid}', f.id, 'Kit', 'Matchley', 'kit.matchley@example.com', '', 'Mother', '', '', '', '' from f returning id, family_id),
        c as (insert into public.campers (camp_id, family_id, guardian_id, legal_first_name, legal_last_name, birth_date, gender, grade_entering)
              select '${cid}', g.family_id, g.id, 'Remy', 'Matchley', '2015-02-02', 'male', 5 from g returning id)
       insert into public.health_profiles (camper_id, camp_id, dietary_restrictions) select c.id, '${cid}', 'Vegetarian' from c;`);
  const remy = sql(`select id from public.campers where camp_id='${cid}' and legal_first_name='Remy' and legal_last_name='Matchley'`);
  const state = () => sql(`select coalesce(c.preferred_name,'<blank>') || '|' || coalesce(h.allergy_details,'<blank>') || '|' || coalesce(h.has_allergies::text,'<null>') || '|' || coalesce(h.dietary_restrictions,'<blank>') || '|' || (select count(*) from public.participant_history ph join public.seasons s on s.id=ph.season_id where ph.camper_id=c.id and s.year=${year}) || '|' || coalesce(nullif(g.phone,''),'<blank>') from public.campers c join public.guardians g on g.id=c.guardian_id left join public.health_profiles h on h.camper_id=c.id where c.id='${remy}'`);
  const before = state();
  flow.check(before === "<blank>|<blank>|false|Vegetarian|0|<blank>", `on file before: nickname, allergy, ${year} attendance and phone blank (${before})`);

  const mixed = `${flow.dir}/mixed.csv`;
  writeFileSync(mixed, csv([
    "Remy,Matchley,Rem,2015-02-02,M,5,Kit,Matchley,kit.matchley@example.com,555-0142,Latex",
    "Nia,Newcomb,,2016-04-04,F,4,Ned,Newcomb,ned.newcomb@example.com,555-0143,",
  ]));
  const page = await login(flow, "director", "desktop");

  // 1. Matched camper + one new camper: import, then undo.
  await importFile(page, flow, mixed, 2, "mixed");
  const afterImport = state();
  flow.check(afterImport === "Rem|Latex|true|Vegetarian|1|555-0142", `import filled the blanks and marked ${year} (${afterImport})`);
  flow.check(sql(`select count(*) from public.campers where camp_id='${cid}' and legal_last_name='Newcomb'`) === "1", "new camper added");
  const msg1 = await undoNewest(page, flow, "mixed");
  flow.note(`undo message: ${msg1}`);
  flow.check(/Removed 1 camper and 1 family this import added\. Put back \d+ details/.test(msg1), "undo message names what was removed and put back");
  const afterUndo = state();
  flow.check(afterUndo === before, `undo restored the camper on file exactly (${afterUndo})`);
  flow.check(sql(`select count(*) from public.campers where id='${remy}'`) === "1", "camper on file kept");
  flow.check(sql(`select count(*) from public.campers where camp_id='${cid}' and legal_last_name='Newcomb'`) === "0", "new camper removed");
  flow.check(sql(`select count(*) from public.guardians where camp_id='${cid}' and email='ned.newcomb@example.com'`) === "0", "new parent removed");

  // 2. Matched-only sheet: Undo is offered, and a later staff edit survives it.
  const matchedOnly = `${flow.dir}/matched-only.csv`;
  writeFileSync(matchedOnly, csv(["Remy,Matchley,Rem,2015-02-02,M,5,Kit,Matchley,kit.matchley@example.com,555-0142,Latex"]));
  await importFile(page, flow, matchedOnly, 1, "matched-only");
  flow.check(state() === "Rem|Latex|true|Vegetarian|1|555-0142", "matched-only import filled the blanks");
  sql(`update public.campers set preferred_name='Remington' where id='${remy}'`);
  await goto(page, "/admin/import");
  const undoCount = await page.locator("section", { hasText: "Past imports" }).locator("li").first().getByRole("button", { name: "Undo" }).count();
  flow.check(undoCount === 1, "Undo offered for an import that only matched people on file");
  const msg2 = await undoNewest(page, flow, "matched-only");
  flow.note(`undo message: ${msg2}`);
  flow.check(/Left 1 detail your team has changed since/.test(msg2), "undo says it left the staff edit alone");
  const final = state();
  flow.check(final === "Remington|<blank>|false|Vegetarian|0|<blank>", `staff nickname kept, everything else put back (${final})`);
  await page.context().close();
}
