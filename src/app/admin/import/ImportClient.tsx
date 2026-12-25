"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, FileSpreadsheet, Upload } from "lucide-react";
import { PageHeader, buttonClass, selectClass } from "@/components/ui";
import {
  IMPORT_FIELDS,
  IMPORT_LIMITS,
  buildRows,
  cellText,
  chunkHouseholds,
  findHeaderRow,
  groupHouseholds,
  guessMapping,
  isImportFieldKey,
  missingRequiredFields,
  type Cell,
  type ImportFieldKey,
  type ImportHousehold,
} from "@/lib/roster-import";
import { track } from "@/lib/track";

type Step = "upload" | "match" | "check" | "done";
type Parsed = { fileName: string; sheets: string[]; sheet: number; grid: Cell[][] };
type PreviewRow = { familyOnFile: boolean; campersOnFile: number };
type Totals = Partial<Record<"families_created" | "families_matched" | "guardians_created" | "guardians_matched" | "campers_created" | "campers_matched" | "health_profiles" | "history_rows", number>>;
type PastImport = { id: string; file_name: string; season_year: number | null; created_at: string; totals: Totals; undone_at: string | null };

const SAMPLE_CSV = [
  "Camper First Name,Camper Last Name,Birth Date,Gender,Grade,Parent First Name,Parent Last Name,Parent Email,Parent Phone,Second Parent First Name,Second Parent Email,Street Address,City,State,Zip,Allergies,Medications",
  "Ava,Lee,2014-05-03,Female,6,Sam,Lee,sam.lee@example.com,555-0100,Jordan,jordan.lee@example.com,1 Oak St,Dover,NJ,07801,Peanuts,",
  "Ben,Lee,2016-01-09,Male,4,Sam,Lee,sam.lee@example.com,555-0100,,,1 Oak St,Dover,NJ,07801,,Inhaler as needed",
].join("\n");

function lastSummer(today = new Date()): number {
  return today.getMonth() >= 7 ? today.getFullYear() : today.getFullYear() - 1;
}

function newId(): string {
  return crypto.randomUUID();
}

function plural(n: number, one: string, many = `${one}s`) {
  return `${n.toLocaleString()} ${n === 1 ? one : many}`;
}

function download(filename: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

const STEPS: { key: Step; label: string }[] = [
  { key: "upload", label: "Upload" },
  { key: "match", label: "Match columns" },
  { key: "check", label: "Check and import" },
  { key: "done", label: "Done" },
];

export default function ImportClient() {
  const [step, setStep] = useState<Step>("upload");
  const [parsed, setParsed] = useState<Parsed | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [headerRow, setHeaderRow] = useState(0);
  const [mapping, setMapping] = useState<Record<number, ImportFieldKey | "">>({});
  const [seasonYear, setSeasonYear] = useState<number | null>(lastSummer());
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [preview, setPreview] = useState<PreviewRow[] | null>(null);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [totals, setTotals] = useState<Totals | null>(null);
  const [importId, setImportId] = useState<string | null>(null);
  const [past, setPast] = useState<PastImport[]>([]);
  const [undoMessage, setUndoMessage] = useState("");

  const loadPast = useCallback(async () => {
    try {
      const response = await fetch("/api/admin/import", { cache: "no-store" });
      if (response.ok) setPast((await response.json()).imports ?? []);
    } catch {}
  }, []);
  useEffect(() => { void loadPast(); }, [loadPast]);

  const headers = useMemo(() => (parsed ? (parsed.grid[headerRow] ?? []).map(cellText) : []), [parsed, headerRow]);
  const rows = useMemo(() => (parsed ? buildRows(parsed.grid, headerRow, mapping) : []), [parsed, headerRow, mapping]);
  const ready = useMemo(() => rows.filter((r) => r.problems.length === 0), [rows]);
  const blocked = useMemo(() => rows.filter((r) => r.problems.length > 0), [rows]);
  const warned = useMemo(() => ready.filter((r) => r.warnings.length > 0), [ready]);
  const households = useMemo<ImportHousehold[]>(() => groupHouseholds(rows), [rows]);
  const missing = useMemo(() => missingRequiredFields(mapping), [mapping]);
  const tooMany = rows.length > IMPORT_LIMITS.maxRows;

  async function readFile(chosen: File, sheet = 0) {
    setError(""); setBusy("Reading your spreadsheet…");
    try {
      const form = new FormData();
      form.append("file", chosen);
      form.append("sheet", String(sheet));
      const response = await fetch("/api/admin/import/parse", { method: "POST", body: form });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "That file couldn't be read.");
      const next = data as Parsed;
      const header = Math.max(0, findHeaderRow(next.grid));
      setFile(chosen);
      setParsed(next);
      setHeaderRow(header);
      setMapping(guessMapping((next.grid[header] ?? []).map(cellText)));
      setPreview(null);
      setStep("match");
      track("roster_import_file_read", { columns: (next.grid[header] ?? []).length, rows: next.grid.length });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy("");
    }
  }

  async function post(body: Record<string, unknown>) {
    const response = await fetch("/api/admin/import", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.message || data.error || "Something went wrong. Try again.");
    return data;
  }

  async function goToCheck() {
    setError(""); setBusy("Looking for families already on file…"); setPreview(null); setImportId(null);
    try {
      const result: PreviewRow[] = [];
      for (const chunk of chunkHouseholds(households)) {
        const data = await post({ mode: "preview", households: chunk });
        result.push(...data.households);
      }
      setPreview(result);
      setStep("check");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy("");
    }
  }

  async function runImport() {
    const id = importId ?? newId();
    setImportId(id);
    setError("");
    const chunks = chunkHouseholds(households);
    const sum: Totals = {};
    setProgress({ done: 0, total: chunks.length });
    setBusy("Importing…");
    try {
      for (const [index, chunk] of chunks.entries()) {
        let data: { result: Totals } | null = null;
        for (let attempt = 0; attempt < 3 && !data; attempt += 1) {
          try {
            data = await post({ mode: "commit", importId: id, chunk: index, fileName: parsed?.fileName ?? "", seasonYear, households: chunk });
          } catch (e) {
            if (attempt === 2) throw e;
            await new Promise((r) => setTimeout(r, 800 * (attempt + 1)));
          }
        }
        for (const [k, v] of Object.entries(data!.result)) sum[k as keyof Totals] = (sum[k as keyof Totals] ?? 0) + (v as number);
        setProgress({ done: index + 1, total: chunks.length });
      }
      setTotals(sum);
      setStep("done");
      track("roster_import_completed", { campers_created: sum.campers_created ?? 0, campers_matched: sum.campers_matched ?? 0, families_created: sum.families_created ?? 0, marked_season: seasonYear !== null });
      void loadPast();
    } catch (e) {
      setError(`${(e as Error).message} Campers in the parts that finished are saved. Press Import again to finish the rest; nobody is added twice.`);
    } finally {
      setBusy(""); setProgress(null);
    }
  }

  async function undo(id: string) {
    setUndoMessage(""); setError(""); setBusy("Undoing import…");
    try {
      const response = await fetch("/api/admin/import/undo", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ importId: id }) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || data.error || "The import couldn't be undone.");
      const r = data.result as { campers_removed: number; families_removed: number; campers_kept: number; details_restored?: number; details_kept?: number };
      setUndoMessage(undoSummary(r));
      track("roster_import_undone", { campers_removed: r.campers_removed });
      if (id === importId) reset();
      void loadPast();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy("");
    }
  }

  function reset() {
    setStep("upload"); setParsed(null); setFile(null); setMapping({}); setPreview(null); setTotals(null); setImportId(null); setError("");
  }

  const familiesOnFile = preview?.filter((p) => p.familyOnFile).length ?? 0;
  const campersOnFile = preview?.reduce((n, p) => n + p.campersOnFile, 0) ?? 0;
  const camperCount = households.reduce((n, h) => n + h.campers.length, 0);
  const yearOptions = Array.from({ length: 6 }, (_, i) => lastSummer() - i);

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-10 sm:px-6">
      <PageHeader
        eyebrow="Registration"
        title="Import a roster"
        description="Upload last year's spreadsheet and your families and campers are on file in a few minutes. Works with exports from CampMinder, UltraCamp, CampBrain, Google Forms, or any sheet with one camper per row."
        actions={<button type="button" className={buttonClass("secondary")} onClick={() => download("camper-roster-sample.csv", SAMPLE_CSV)}>Download a sample sheet</button>}
      />

      <ol className="flex flex-wrap gap-2 text-xs font-bold" aria-label="Import steps">
        {STEPS.map((s, i) => {
          const current = STEPS.findIndex((x) => x.key === step);
          return (
            <li key={s.key} aria-current={s.key === step ? "step" : undefined} className={`rounded-full border px-3 py-1 ${i === current ? "border-forest-700 bg-forest-50 text-forest-900" : i < current ? "border-stone-200 bg-white text-stone-500" : "border-stone-200 bg-white text-stone-400"}`}>
              {i + 1}. {s.label}
            </li>
          );
        })}
      </ol>

      {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">{error}</p>}
      {busy && <p role="status" className="rounded-xl border border-forest-100 bg-forest-50 p-4 text-sm font-semibold text-forest-900">{busy}{progress && ` Part ${progress.done} of ${progress.total}.`}</p>}
      {undoMessage && <p role="status" className="rounded-xl border border-stone-200 bg-white p-4 text-sm text-stone-700">{undoMessage}</p>}

      {step === "upload" && (
        <section className="space-y-4">
          <label
            className="flex cursor-pointer flex-col items-center gap-3 rounded-2xl border-2 border-dashed border-stone-300 bg-white p-10 text-center hover:border-forest-700"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => { e.preventDefault(); const f = e.dataTransfer.files?.[0]; if (f) void readFile(f); }}
          >
            <Upload className="h-10 w-10 text-forest-700" aria-hidden="true" />
            <span className="text-lg font-bold text-stone-900">Drop your spreadsheet here, or choose a file</span>
            <span className="max-w-md text-sm text-stone-500">Excel (.xlsx) or CSV, up to 4 MB and {IMPORT_LIMITS.maxRows.toLocaleString()} rows. In Google Sheets use File, Download, then .xlsx or .csv.</span>
            <input type="file" accept=".csv,.tsv,.txt,.xlsx,.xlsm,.xls" className="sr-only" disabled={Boolean(busy)} onChange={(e) => { const f = e.target.files?.[0]; if (f) void readFile(f); e.target.value = ""; }} />
          </label>
          <p className="text-sm text-stone-600">
            Nothing is saved until you press Import on the last step. Parents are matched by email and campers by name and birth date, so families already on file are not added twice. No registrations, invoices or emails are created.
          </p>
        </section>
      )}

      {step === "match" && parsed && (
        <section className="space-y-5">
          <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-stone-200 bg-white p-4">
            <FileSpreadsheet className="h-6 w-6 text-forest-700" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p className="truncate font-bold text-stone-900">{parsed.fileName}</p>
              <p className="text-xs text-stone-500">{plural(rows.length, "row")} found under the header row</p>
            </div>
            {parsed.sheets.length > 1 && (
              <label className="text-xs font-bold text-stone-600">Sheet
                <select className={`${selectClass} ml-2`} value={parsed.sheet} onChange={(e) => file && void readFile(file, Number(e.target.value))}>
                  {parsed.sheets.map((name, i) => <option key={name + i} value={i}>{name}</option>)}
                </select>
              </label>
            )}
            <label className="text-xs font-bold text-stone-600">Header row
              <select className={`${selectClass} ml-2`} value={headerRow} onChange={(e) => { const r = Number(e.target.value); setHeaderRow(r); setMapping(guessMapping((parsed.grid[r] ?? []).map(cellText))); }}>
                {parsed.grid.slice(0, 10).map((_, i) => <option key={i} value={i}>Row {i + 1}</option>)}
              </select>
            </label>
            <button type="button" className={buttonClass("quiet")} onClick={reset}>Choose a different file</button>
          </div>

          <div>
            <h2 className="font-display text-xl font-bold text-stone-900">Which detail is in each column?</h2>
            <p className="mt-1 text-sm text-stone-600">We guessed from your headers. Fix anything that's wrong and set columns you don't need to "Leave out".</p>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-stone-200 bg-white">
            <table className="w-full text-left text-sm">
              <thead className="bg-stone-50 text-xs uppercase tracking-wide text-stone-500">
                <tr><th className="p-3">Your column</th><th className="p-3">Examples</th><th className="p-3">Goes into</th></tr>
              </thead>
              <tbody>
                {headers.map((header, index) => {
                  const samples = parsed.grid.slice(headerRow + 1).map((r) => cellText(r?.[index])).filter(Boolean).slice(0, 3);
                  if (!header && samples.length === 0) return null;
                  return (
                    <tr key={index} className="border-t border-stone-100">
                      <td className="p-3 font-bold text-stone-900">{header || <span className="text-stone-400">Column {index + 1}</span>}</td>
                      <td className="max-w-xs truncate p-3 text-stone-500">{samples.join(" · ") || "Empty"}</td>
                      <td className="p-3">
                        <select
                          aria-label={`Detail for column ${header || index + 1}`}
                          className={selectClass}
                          value={mapping[index] ?? ""}
                          onChange={(e) => {
                            const value = e.target.value;
                            setMapping((m) => {
                              const next = { ...m };
                              if (isImportFieldKey(value)) for (const k of Object.keys(next)) if (next[Number(k)] === value) next[Number(k)] = "";
                              next[index] = isImportFieldKey(value) ? value : "";
                              return next;
                            });
                          }}
                        >
                          <option value="">Leave out</option>
                          {[...new Set(IMPORT_FIELDS.map((f) => f.group))].map((group) => (
                            <optgroup key={group} label={group}>
                              {IMPORT_FIELDS.filter((f) => f.group === group).map((f) => <option key={f.key} value={f.key}>{f.label}</option>)}
                            </optgroup>
                          ))}
                        </select>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <fieldset className="rounded-2xl border border-stone-200 bg-white p-4">
            <legend className="px-1 text-sm font-bold text-stone-900">Did these campers come to camp?</legend>
            <p className="text-sm text-stone-600">Marking the summer they came lists them under Returning people, so you can invite them back and see who has registered again.</p>
            <select className={`${selectClass} mt-3`} value={seasonYear ?? ""} onChange={(e) => setSeasonYear(e.target.value ? Number(e.target.value) : null)}>
              {yearOptions.map((y) => <option key={y} value={y}>Yes, they were campers in summer {y}</option>)}
              <option value="">No, just add them to our records</option>
            </select>
          </fieldset>

          {missing.length > 0 && (
            <p className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">Pick a column for: {missing.join(", ")}.</p>
          )}
          {tooMany && <p className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">This sheet has more than {IMPORT_LIMITS.maxRows.toLocaleString()} rows. Split it into smaller files and import each one.</p>}

          <div className="flex flex-wrap items-center gap-3">
            <button type="button" className={buttonClass("primary")} disabled={missing.length > 0 || tooMany || ready.length === 0 || Boolean(busy)} onClick={() => void goToCheck()}>
              Check {plural(ready.length, "camper")}
            </button>
            {missing.length === 0 && blocked.length > 0 && <span className="text-sm text-stone-600">{plural(blocked.length, "row")} can't be imported yet; you'll see why on the next step.</span>}
          </div>
        </section>
      )}

      {step === "check" && preview && (
        <section className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-3">
            <Stat label="Campers to import" value={camperCount - campersOnFile} note={campersOnFile ? `${plural(campersOnFile, "camper")} already on file will be updated, not added again` : "None of them are on file yet"} />
            <Stat label="Families" value={households.length} note={familiesOnFile ? `${plural(familiesOnFile, "family", "families")} already on file` : "All new"} />
            <Stat label="Rows that need fixing" value={blocked.length} note={blocked.length ? "These are left out" : "Every row is ready"} tone={blocked.length ? "warn" : "ok"} />
          </div>

          {blocked.length > 0 && (
            <details open className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-950">
              <summary className="cursor-pointer font-bold"><AlertTriangle className="mr-1 inline h-4 w-4" aria-hidden="true" />{plural(blocked.length, "row")} will be left out</summary>
              <p className="mt-2 text-sm">Fix these in your spreadsheet and upload it again later; the rows already imported won't be added twice.</p>
              <ul className="mt-3 max-h-64 space-y-1 overflow-y-auto text-sm">
                {blocked.slice(0, 200).map((r) => <li key={r.line}><span className="font-bold">Row {r.line}</span>{r.camper.first_name || r.camper.last_name ? ` (${r.camper.first_name} ${r.camper.last_name})` : ""}: {r.problems.join("; ")}</li>)}
              </ul>
            </details>
          )}

          {warned.length > 0 && (
            <details className="rounded-2xl border border-stone-200 bg-white p-4">
              <summary className="cursor-pointer font-bold text-stone-900">{plural(warned.length, "row")} imported with a note</summary>
              <ul className="mt-3 max-h-64 space-y-1 overflow-y-auto text-sm text-stone-700">
                {warned.slice(0, 200).map((r) => <li key={r.line}><span className="font-bold">Row {r.line}</span> ({r.camper.first_name} {r.camper.last_name}): {r.warnings.join("; ")}</li>)}
              </ul>
            </details>
          )}

          <div className="overflow-x-auto rounded-2xl border border-stone-200 bg-white">
            <table className="w-full text-left text-sm">
              <thead className="bg-stone-50 text-xs uppercase tracking-wide text-stone-500">
                <tr><th className="p-3">Family</th><th className="p-3">Parents</th><th className="p-3">Campers</th><th className="p-3">On file?</th></tr>
              </thead>
              <tbody>
                {households.slice(0, 100).map((h, i) => (
                  <tr key={h.lines.join("-")} className="border-t border-stone-100 align-top">
                    <td className="p-3 font-bold text-stone-900">{h.guardians[0]?.last_name || h.campers[0].last_name}</td>
                    <td className="p-3 text-stone-700">{h.guardians.map((g) => <span key={g.email + g.first_name} className="block">{[g.first_name, g.last_name].filter(Boolean).join(" ")}{g.email && <span className="text-stone-500"> · {g.email}</span>}</span>)}</td>
                    <td className="p-3 text-stone-700">{h.campers.map((c) => <span key={c.line} className="block">{c.first_name} {c.last_name} <span className="text-stone-500">· {c.birth_date} · {c.gender === "male" ? "M" : "F"} · grade {c.grade === 0 ? "K" : c.grade}</span></span>)}</td>
                    <td className="p-3">{preview[i]?.familyOnFile ? <span className="font-semibold text-forest-800">Yes{preview[i].campersOnFile ? `, ${preview[i].campersOnFile} of ${h.campers.length}` : ""}</span> : <span className="text-stone-500">New</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {households.length > 100 && <p className="border-t border-stone-100 p-3 text-sm text-stone-500">Showing the first 100 of {households.length.toLocaleString()} families.</p>}
          </div>

          <p className="text-sm text-stone-600">
            {seasonYear ? `Campers will be marked as coming in summer ${seasonYear}. ` : ""}People already on file keep what you have; only blank details are filled in from the sheet. {UNDO_SCOPE}
          </p>
          <div className="flex flex-wrap gap-3">
            <button type="button" className={buttonClass("primary")} disabled={Boolean(busy) || households.length === 0} onClick={() => void runImport()}>
              Import {plural(camperCount, "camper")}
            </button>
            <button type="button" className={buttonClass("secondary")} disabled={Boolean(busy)} onClick={() => setStep("match")}>Back to columns</button>
          </div>
        </section>
      )}

      {step === "done" && totals && (
        <section className="space-y-5 rounded-2xl border border-forest-100 bg-white p-6">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="h-7 w-7 shrink-0 text-forest-700" aria-hidden="true" />
            <div>
              <h2 className="font-display text-2xl font-black text-stone-900">Your roster is in</h2>
              <p className="mt-1 text-stone-700">
                Added {plural(totals.campers_created ?? 0, "camper")} in {plural(totals.families_created ?? 0, "new family", "new families")}
                {(totals.campers_matched ?? 0) > 0 && `, and updated ${plural(totals.campers_matched ?? 0, "camper")} already on file`}.
                {(totals.health_profiles ?? 0) > 0 && ` Health notes saved for ${plural(totals.health_profiles ?? 0, "camper")}.`}
                {blocked.length > 0 && ` ${plural(blocked.length, "row")} were left out.`}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-3">
            {seasonYear && <Link className={buttonClass("primary")} href="/admin/returning">See returning campers</Link>}
            <Link className={buttonClass(seasonYear ? "secondary" : "primary")} href="/admin/exports">Open reports</Link>
            <button type="button" className={buttonClass("secondary")} onClick={reset}>Import another file</button>
            {importId && <button type="button" className={buttonClass("destructive")} disabled={Boolean(busy)} onClick={() => void undo(importId)}>Undo this import</button>}
          </div>
        </section>
      )}

      {past.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-sm font-bold uppercase tracking-wide text-stone-500">Past imports</h2>
          <p className="text-xs text-stone-500">{UNDO_SCOPE}</p>
          <ul className="divide-y divide-stone-100 rounded-2xl border border-stone-200 bg-white">
            {past.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
                <div className="min-w-0">
                  <p className="truncate font-bold text-stone-900">{p.file_name || "Spreadsheet"}</p>
                  <p className="text-stone-500">
                    {new Date(p.created_at).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })} · {plural(p.totals?.campers_created ?? 0, "camper")} added{(p.totals?.campers_matched ?? 0) > 0 ? `, ${(p.totals?.campers_matched ?? 0).toLocaleString()} already on file` : ""}
                    {p.season_year ? ` · summer ${p.season_year}` : ""}{p.undone_at ? " · undone" : ""}
                  </p>
                </div>
                {!p.undone_at && <button type="button" className={buttonClass("quiet", "sm")} disabled={Boolean(busy)} onClick={() => void undo(p.id)}>Undo</button>}
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className="text-xs text-stone-500">
        Older registration workbooks Camper Roster loaded for you are under <Link className="underline" href="/admin/history">Historical records</Link>.
      </p>
    </main>
  );
}

/** What Undo does, shown before Import and next to the Undo buttons. */
const UNDO_SCOPE = "Undo removes the families and campers this import added and puts back any blank details it filled in or summers it marked on people already on file. Anything your team has changed since, and anyone who has registered, paid or had documents uploaded, is left as it is.";

function undoSummary(r: { campers_removed: number; families_removed: number; campers_kept: number; details_restored?: number; details_kept?: number }): string {
  const parts: string[] = [];
  if (r.campers_removed || r.families_removed) parts.push(`Removed ${plural(r.campers_removed, "camper")} and ${plural(r.families_removed, "family", "families")} this import added.`);
  if (r.details_restored) parts.push(`Put back ${plural(r.details_restored, "detail")} it had filled in on people already on file.`);
  if (r.campers_kept) parts.push(`Kept ${plural(r.campers_kept, "camper")} who have registered, paid or have documents on file.`);
  if (r.details_kept) parts.push(`Left ${plural(r.details_kept, "detail")} your team has changed since.`);
  return parts.join(" ") || "Undone. This import had not changed anything that is still on file.";
}

function Stat({ label, value, note, tone }: { label: string; value: number; note: string; tone?: "ok" | "warn" }) {
  return (
    <div className={`rounded-2xl border p-4 ${tone === "warn" ? "border-amber-300 bg-amber-50" : "border-stone-200 bg-white"}`}>
      <p className="text-xs font-bold uppercase tracking-wide text-stone-500">{label}</p>
      <p className="mt-1 font-display text-3xl font-black text-stone-900">{value.toLocaleString()}</p>
      <p className="mt-1 text-xs text-stone-600">{note}</p>
    </div>
  );
}
