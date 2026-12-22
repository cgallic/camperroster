import { BASE, goto, login, pageProblem, sql, campId } from "../lib.mjs";
import ExcelJS from "exceljs";
import { mkdirSync } from "node:fs";

export const title = "Import a roster from last year's Excel sheet, re-upload matches, undo";

async function workbook(path) {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("2026 Campers");
  ws.addRow(["Camp Hope 2026 roster (exported)"]);
  ws.addRow([]);
  ws.addRow(["Child's First Name", "Child's Last Name", "Date of Birth", "Gender", "Grade Completed", "Parent First Name", "Parent Last Name", "Parent Email", "Parent Cell Phone", "Second Parent First Name", "Second Parent Email", "Address Line 1", "City", "State", "Zip", "Allergies", "Medications", "T-Shirt Size", "Emergency Contact Phone"]);
  const d = (y, m, day) => new Date(Date.UTC(y, m - 1, day));
  ws.addRow(["Ivy", "Importa", d(2014, 5, 3), "F", "5th", "Sam", "Importa", { text: "sam.importa@example.com", hyperlink: "mailto:sam.importa@example.com" }, "555-0100", "Jo", "jo.importa@example.com", "1 Oak St", "Dover", "NJ", 7801, "Peanuts", "None", "YM", "555-9999"]);
  ws.addRow(["Max", "Importa", "1/9/2016", "M", "3", "Sam", "Importa", "sam.importa@example.com", "", "", "", "", "", "", "", "N/A", "Inhaler", "YS", ""]);
  ws.addRow(["Lena", "Rowe", d(2015, 7, 1), "Female", "", "Pat", "Rowe", "pat.rowe@example.com", "555-0101", "", "", "9 Elm", "Lititz", "PA", "17543", "", "", "YL", ""]);
  ws.addRow(["Tom", "Broken", "someday", "M", "4", "Al", "Broken", "al.broken@example.com", "", "", "", "", "", "", "", "", "", "", ""]);
  ws.addRow([]);
  await wb.xlsx.writeFile(path);
}

export default async function (flow) {
  const cid = campId();
  sql(`delete from public.campers where camp_id='${cid}' and legal_last_name in ('Importa','Rowe','Broken'); delete from public.guardians where camp_id='${cid}' and (email like '%importa@example.com' or email in ('pat.rowe@example.com','al.broken@example.com')); delete from public.families where camp_id='${cid}' and household_name in ('Importa family','Rowe family');`);
  mkdirSync(flow.dir, { recursive: true });
  const file = `${flow.dir}/roster-2026.xlsx`;
  await workbook(file);

  const page = await login(flow, "director", "desktop");
  const res = await goto(page, "/admin/import");
  flow.check(res?.status() === 200, `Import a roster loads (${res?.status()})`);
  const p = await pageProblem(page); if (p) flow.fail(p);
  await flow.shot(page, "upload");

  await page.locator('input[type="file"]').setInputFiles(file);
  await page.getByText("Which detail is in each column?").waitFor({ timeout: 20000 });
  await flow.shot(page, "match-columns");
  const selected = await page.locator("tbody select").evaluateAll((els) => els.map((e) => e.options[e.selectedIndex]?.text));
  flow.note(`guessed: ${selected.join(" | ")}`);
  flow.check(selected[0] === "Camper first name" && selected[2] === "Birth date" && selected[7] === "Parent email" && selected[10] === "Second parent email", "columns guessed from the headers (title row skipped)");
  flow.check(selected[17] === "Leave out" && selected[18] === "Leave out", "T-shirt and emergency contact left out");

  await page.getByRole("button", { name: /^Check 3 campers$/ }).click();
  await page.getByText("Campers to import").waitFor({ timeout: 20000 });
  await flow.shot(page, "check");
  const body = await page.locator("main").innerText();
  flow.check(/Row 7 \(Tom Broken\): Birth date "someday" isn't a date/.test(body), "bad row listed with its row number and reason");
  flow.check(/No grade; set to \d+ from birth date/.test(body) || /imported with a note/.test(body), "missing grade noted");

  await page.getByRole("button", { name: /^Import 3 campers$/ }).click();
  await page.getByText("Your roster is in").waitFor({ timeout: 30000 });
  await flow.shot(page, "done");
  const done = await page.locator("main").innerText();
  flow.check(/Added 3 campers in 2 new families/.test(done), `done screen counts (${done.match(/Added[^.]*\./)?.[0]})`);

  const fam = sql(`select count(distinct c.family_id) || '/' || count(*) from public.campers c where c.camp_id='${cid}' and c.legal_last_name in ('Importa','Rowe')`);
  flow.check(fam === "2/3", `3 campers in 2 families in the database (${fam})`);
  const ivy = sql(`select c.birth_date || ' ' || c.gender || ' ' || c.grade_entering || ' ' || g.email || ' ' || g.zip || ' ' || coalesce(h.allergy_details,'') from public.campers c join public.guardians g on g.id=c.guardian_id left join public.health_profiles h on h.camper_id=c.id where c.camp_id='${cid}' and c.legal_first_name='Ivy'`);
  flow.check(ivy === "2014-05-03 female 5 sam.importa@example.com 07801 Peanuts", `Ivy stored right (${ivy})`);
  const guardians = sql(`select count(*) from public.guardians where camp_id='${cid}' and email in ('sam.importa@example.com','jo.importa@example.com','pat.rowe@example.com')`);
  flow.check(guardians === "3", `3 parents, siblings share theirs (${guardians})`);
  const maxMeds = sql(`select coalesce(h.medication_details,'') || '|' || coalesce(h.allergy_details,'') from public.campers c join public.health_profiles h on h.camper_id=c.id where c.camp_id='${cid}' and c.legal_first_name='Max'`);
  flow.check(maxMeds === "Inhaler|", `"N/A" allergies not recorded, medication kept (${maxMeds})`);
  const hist = sql(`select count(*) from public.participant_history ph join public.seasons s on s.id=ph.season_id join public.campers c on c.id=ph.camper_id where c.camp_id='${cid}' and c.legal_last_name in ('Importa','Rowe') and s.year=${new Date().getMonth() >= 7 ? new Date().getFullYear() : new Date().getFullYear() - 1}`);
  flow.check(hist === "3", `marked as last summer's campers (${hist})`);

  // Upload the same file again: everyone is already on file.
  await page.getByRole("button", { name: "Import another file" }).click();
  await page.locator('input[type="file"]').setInputFiles(file);
  await page.getByRole("button", { name: /^Check 3 campers$/ }).click();
  await page.getByText("Campers to import").waitFor({ timeout: 20000 });
  const again = await page.locator("main").innerText();
  flow.check(/3 campers already on file will be updated/.test(again), "re-upload shows the campers as already on file");
  await page.getByRole("button", { name: /^Import 3 campers$/ }).click();
  await page.getByText("Your roster is in").waitFor({ timeout: 30000 });
  const total = sql(`select count(*) from public.campers where camp_id='${cid}' and legal_last_name in ('Importa','Rowe')`);
  flow.check(total === "3", `no duplicates after importing twice (${total})`);
  await flow.shot(page, "past-imports");

  // Undo the first import from the Past imports list.
  await page.locator("li").filter({ hasText: "3 campers added" }).first().getByRole("button", { name: "Undo" }).click();
  await page.getByText(/Removed 3 campers and 2 families/).waitFor({ timeout: 20000 });
  const after = sql(`select count(*) from public.campers where camp_id='${cid}' and legal_last_name in ('Importa','Rowe')`);
  flow.check(after === "0", `undo removed the imported campers (${after})`);
  await flow.shot(page, "after-undo");

  // Phone width and a counselor (no access).
  await page.setViewportSize({ width: 390, height: 844 });
  await goto(page, "/admin/import");
  await flow.shot(page, "upload-phone");
  await page.context().close();
  const counselor = await login(flow, "counselor", "desktop");
  const r = await counselor.request.post(`${BASE}/api/admin/import`, { data: { mode: "preview", households: [] } });
  flow.check(r.status() === 403, `counselor can't use the import API (${r.status()})`);
  await counselor.context().close();
}
