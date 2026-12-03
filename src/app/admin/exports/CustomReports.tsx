"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Copy, Download, Mail, Play, Plus, Save, Trash2, X } from "lucide-react";
import {
  EMPTY_DEFINITION,
  OP_LABELS,
  POPULATION_LABELS,
  REPORT_POPULATIONS,
  UNARY_FILTER_OPS,
  opsForKind,
  type FilterOp,
  type ReportDefinition,
  type ReportField,
  type ReportFilter,
  type ReportPopulation,
} from "@/lib/custom-reports";
import { Button, FilterChip, Notice, Panel, inputClass, selectClass } from "@/components/ui";

export type SavedReport = { id: string; name: string; definition: ReportDefinition };
type Template = { id: string; code: string; name: string };
type Result = { headers: string[]; rows: string[][]; count: number };

/** Rows shown on screen; the CSV always carries all of them. */
const SCREEN_ROWS = 200;

/**
 * Build a list from any question on this season's forms, save it as a named
 * report, and download it or start an email to it. Running and downloading
 * read live data every time; a saved report is only its columns and filters.
 */
export default function CustomReports({
  catalog,
  initialSaved,
  savedUnavailable,
  initialReportId,
  templates,
  role,
}: {
  catalog: Record<ReportPopulation, ReportField[]>;
  initialSaved: SavedReport[];
  savedUnavailable: boolean;
  initialReportId: string | null;
  templates: Template[];
  role: string;
}) {
  const [saved, setSaved] = useState<SavedReport[]>(initialSaved);
  const opened = initialSaved.find((r) => r.id === initialReportId) ?? null;
  const [currentId, setCurrentId] = useState<string | null>(opened?.id ?? null);
  const [name, setName] = useState(opened?.name ?? "");
  const [definition, setDefinition] = useState<ReportDefinition>(opened?.definition ?? EMPTY_DEFINITION);
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [templateCode, setTemplateCode] = useState(templates[0]?.code ?? "");
  const [preview, setPreview] = useState<{ audienceLabel: string; recipients: { email: string; name?: string | null }[] } | null>(null);

  const fields = catalog[definition.population];
  const byKey = useMemo(() => new Map(fields.map((f) => [f.key, f])), [fields]);
  const groups = useMemo(() => {
    const out = new Map<string, ReportField[]>();
    for (const f of fields) out.set(f.group, [...(out.get(f.group) ?? []), f]);
    return [...out.entries()];
  }, [fields]);

  const update = (patch: Partial<ReportDefinition>) => {
    setDefinition((d) => ({ ...d, ...patch }));
    setResult(null);
    setPreview(null);
  };

  const open = (report: SavedReport | null) => {
    setCurrentId(report?.id ?? null);
    setName(report?.name ?? "");
    setDefinition(report?.definition ?? EMPTY_DEFINITION);
    setResult(null);
    setPreview(null);
    setError(null);
    setNotice(null);
  };

  const call = async <T,>(fn: () => Promise<T>) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      return await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      return null;
    } finally {
      setBusy(false);
    }
  };

  const json = async (res: Response) => {
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(body?.error || "Something went wrong");
    return body;
  };

  const run = () =>
    call(async () => {
      const res = await fetch("/api/exports/custom", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ definition }),
      });
      setResult(await json(res));
    });

  const downloadCsv = () =>
    call(async () => {
      const res = await fetch("/api/exports/custom", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ definition, format: "csv", name: name || "custom-report" }),
      });
      if (!res.ok) await json(res);
      const blob = await res.blob();
      const named = /filename="([^"]+)"/.exec(res.headers.get("Content-Disposition") ?? "")?.[1];
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = named ?? "custom-report.csv";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      setNotice("CSV downloaded.");
    });

  const save = (asCopy: boolean) =>
    call(async () => {
      const base = name.trim() || "Untitled report";
      const finalName = asCopy ? uniqueName(`${base} (copy)`, saved) : base;
      const res = currentId && !asCopy
        ? await fetch(`/api/exports/templates/${currentId}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name: finalName, definition }),
          })
        : await fetch("/api/exports/templates", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name: finalName, definition }),
          });
      const { template } = await json(res);
      const next: SavedReport = { id: template.id, name: template.name, definition: template.definition };
      setSaved((list) => [...list.filter((r) => r.id !== next.id), next].sort((a, b) => a.name.localeCompare(b.name)));
      setCurrentId(next.id);
      setName(next.name);
      setNotice(asCopy ? `Saved a copy as "${next.name}".` : `Saved "${next.name}".`);
    });

  const remove = () => {
    if (!currentId) return;
    const report = saved.find((r) => r.id === currentId);
    if (!window.confirm(`Delete the saved report "${report?.name ?? name}"? The data it lists is not touched.`)) return;
    void call(async () => {
      await json(await fetch(`/api/exports/templates/${currentId}`, { method: "DELETE" }));
      setSaved((list) => list.filter((r) => r.id !== currentId));
      open(null);
      setNotice("Report deleted.");
    });
  };

  const audienceQuery = () => {
    const params = new URLSearchParams();
    params.set("report", JSON.stringify(definition));
    if (name.trim()) params.set("reportName", name.trim());
    if (currentId) params.set("reportId", currentId);
    return params.toString();
  };

  const previewRecipients = () =>
    call(async () => {
      setPreview(await json(await fetch(`/api/mail/audience?${audienceQuery()}`)));
    });

  const createDraft = () =>
    call(async () => {
      await json(
        await fetch("/api/mail/audience", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ query: audienceQuery(), templateCode }),
        }),
      );
      setNotice("Draft created and waiting for review on the mail queue.");
    });

  const addColumn = (key: string) => {
    if (!key || definition.columns.includes(key)) return;
    update({ columns: [...definition.columns, key] });
  };

  const setFilter = (index: number, patch: Partial<ReportFilter>) =>
    update({ filters: definition.filters.map((f, i) => (i === index ? { ...f, ...patch } : f)) });

  const addFilter = (key: string) => {
    const field = byKey.get(key);
    if (!field) return;
    update({ filters: [...definition.filters, { field: key, op: opsForKind(field.kind)[0], value: null }] });
  };

  const switchPopulation = (population: ReportPopulation) => {
    if (population === definition.population) return;
    update({ ...EMPTY_DEFINITION, population, columns: ["b:fullName", "b:cabin"] });
  };

  return (
    <Panel
      title="Custom reports"
      description="Build a list from any question on this season's forms, for the kitchen, the nurses or a cabin lead. Save it to run again any time."
    >
      <div className="space-y-5">
        {error && <Notice tone="error">{error}</Notice>}
        {notice && <Notice tone="ok">{notice}</Notice>}

        <div className="space-y-1.5">
          <p className="font-mono text-[10px] font-bold uppercase tracking-wide text-stone-500">Saved reports</p>
          {savedUnavailable ? (
            <p className="text-xs text-stone-500">Saving reports is not set up yet. You can still build, download and email a list.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              <FilterChip active={currentId === null} onClick={() => open(null)}>
                <span className="inline-flex items-center gap-1">
                  <Plus className="h-3 w-3" /> New report
                </span>
              </FilterChip>
              {saved.map((r) => (
                <FilterChip key={r.id} active={currentId === r.id} onClick={() => open(r)}>
                  {r.name}
                </FilterChip>
              ))}
            </div>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Report name, e.g. Food allergies (kitchen)"
            className={inputClass + " w-full"}
            maxLength={120}
          />
          <div className="flex gap-1">
            {REPORT_POPULATIONS.map((p) => (
              <FilterChip key={p} active={definition.population === p} onClick={() => switchPopulation(p)}>
                {POPULATION_LABELS[p]}
              </FilterChip>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <p className="font-mono text-[10px] font-bold uppercase tracking-wide text-stone-500">Columns</p>
          <div className="flex flex-wrap items-center gap-2">
            {definition.columns.map((key) => (
              <span
                key={key}
                className="inline-flex items-center gap-1 rounded-full border border-stone-200 bg-stone-50 py-1 pl-2.5 pr-1 text-[11px] font-semibold text-stone-700"
              >
                {byKey.get(key)?.label ?? "Removed question"}
                <button
                  type="button"
                  aria-label="Remove column"
                  onClick={() => update({ columns: definition.columns.filter((c) => c !== key) })}
                  className="rounded-full p-0.5 hover:bg-stone-200"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
            <FieldSelect groups={groups} exclude={definition.columns} placeholder="Add a column" onPick={addColumn} />
          </div>
        </div>

        <div className="space-y-1.5">
          <p className="font-mono text-[10px] font-bold uppercase tracking-wide text-stone-500">
            Filters {definition.filters.length > 1 && <span className="normal-case">(all must match)</span>}
          </p>
          <div className="space-y-2">
            {definition.filters.map((filter, index) => (
              <FilterRow
                key={index}
                filter={filter}
                field={byKey.get(filter.field)}
                onChange={(patch) => setFilter(index, patch)}
                onRemove={() => update({ filters: definition.filters.filter((_, i) => i !== index) })}
              />
            ))}
            <FieldSelect groups={groups} placeholder="Add a filter" onPick={addFilter} />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-stone-600">Sort by</span>
          <select
            value={definition.sortBy ?? ""}
            onChange={(e) => update({ sortBy: e.target.value || null })}
            className={selectClass}
          >
            <option value="">As loaded</option>
            {definition.columns.map((key) => (
              <option key={key} value={key}>
                {byKey.get(key)?.label ?? key}
              </option>
            ))}
          </select>
        </div>

        {role !== "director" && fields.some((f) => f.group === "Health") && (
          <p className="text-xs text-stone-500">Health fields show only for directors and nurses. For you they come back blank.</p>
        )}

        <div className="flex flex-wrap items-center gap-2 border-t border-stone-100 pt-3">
          <Button variant="primary" disabled={busy || !definition.columns.length} onClick={run}>
            <Play className="h-4 w-4" /> Show list
          </Button>
          <Button variant="secondary" disabled={busy || !definition.columns.length} onClick={downloadCsv}>
            <Download className="h-4 w-4" /> Download CSV
          </Button>
          {!savedUnavailable && (
            <>
              <Button variant="secondary" disabled={busy} onClick={() => save(false)}>
                <Save className="h-4 w-4" /> {currentId ? "Save changes" : "Save report"}
              </Button>
              {currentId && (
                <>
                  <Button variant="quiet" disabled={busy} onClick={() => save(true)}>
                    <Copy className="h-4 w-4" /> Duplicate
                  </Button>
                  <Button variant="destructive" disabled={busy} onClick={remove}>
                    <Trash2 className="h-4 w-4" /> Delete
                  </Button>
                </>
              )}
            </>
          )}
        </div>

        {result && (
          <div className="space-y-2">
            <p className="text-sm font-semibold text-stone-800">
              {result.count} {definition.population === "campers" ? "camper" : "volunteer"}
              {result.count === 1 ? "" : "s"}
              {result.count > SCREEN_ROWS && (
                <span className="font-normal text-stone-500"> (showing the first {SCREEN_ROWS}; the CSV has all of them)</span>
              )}
            </p>
            <div className="max-h-[28rem] overflow-auto rounded-xl border border-stone-200">
              <table className="min-w-full text-left text-xs">
                <thead className="sticky top-0 bg-stone-50">
                  <tr>
                    {result.headers.map((h, i) => (
                      <th key={i} className="whitespace-nowrap px-3 py-2 font-bold text-stone-700">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {result.rows.slice(0, SCREEN_ROWS).map((r, i) => (
                    <tr key={i} className="border-t border-stone-100">
                      {r.map((cell, j) => (
                        <td key={j} className="px-3 py-1.5 align-top text-stone-700">
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                  {result.rows.length === 0 && (
                    <tr>
                      <td colSpan={result.headers.length || 1} className="px-3 py-3 text-stone-500">
                        Nobody matches these filters.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <div className="space-y-3 rounded-xl border border-stone-200 bg-stone-50 p-4">
          <p className="flex items-center gap-2 text-sm font-semibold text-stone-800">
            <Mail className="h-4 w-4" /> Email this list
          </p>
          <p className="text-xs text-stone-500">
            {definition.population === "campers"
              ? "Goes to the guardians of the campers on this list."
              : "Goes to the volunteers on this list."}{" "}
            Nothing sends from here. The draft waits on the review queue until someone approves it.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <select value={templateCode} onChange={(e) => setTemplateCode(e.target.value)} className={selectClass}>
              {templates.length === 0 && <option value="">No templates yet</option>}
              {templates.map((t) => (
                <option key={t.id} value={t.code}>
                  {t.name}
                </option>
              ))}
            </select>
            <Button variant="secondary" disabled={busy} onClick={previewRecipients}>
              Preview recipients
            </Button>
            <Button variant="primary" disabled={busy || !templateCode} onClick={createDraft}>
              Create draft for review
            </Button>
            <Link href="/admin/mail" className="text-xs font-semibold text-forest-800 underline underline-offset-2">
              Go to the review queue
            </Link>
          </div>
          {preview && (
            <div>
              <p className="text-sm font-semibold text-stone-800">{preview.audienceLabel}</p>
              <ul className="mt-2 max-h-48 space-y-0.5 overflow-auto text-xs text-stone-600">
                {preview.recipients.map((r) => (
                  <li key={r.email} className="font-mono">
                    {r.name ? `${r.name}: ` : ""}
                    {r.email}
                  </li>
                ))}
                {preview.recipients.length === 0 && <li>Nobody on this list has an email address.</li>}
              </ul>
            </div>
          )}
        </div>
      </div>
    </Panel>
  );
}

function uniqueName(name: string, saved: SavedReport[]): string {
  const taken = new Set(saved.map((r) => r.name.toLowerCase()));
  if (!taken.has(name.toLowerCase())) return name;
  for (let n = 2; n < 100; n += 1) {
    const candidate = `${name} ${n}`;
    if (!taken.has(candidate.toLowerCase())) return candidate;
  }
  return `${name} ${Date.now()}`;
}

/** A dropdown of fields grouped by where they come from. Picking one calls onPick and resets. */
function FieldSelect({
  groups,
  exclude = [],
  placeholder,
  onPick,
}: {
  groups: [string, ReportField[]][];
  exclude?: string[];
  placeholder: string;
  onPick: (key: string) => void;
}) {
  return (
    <select
      value=""
      onChange={(e) => {
        onPick(e.target.value);
        e.target.value = "";
      }}
      className={selectClass + " max-w-full"}
    >
      <option value="">{placeholder}</option>
      {groups.map(([group, list]) => (
        <optgroup key={group} label={group}>
          {list
            .filter((f) => !exclude.includes(f.key))
            .map((f) => (
              <option key={f.key} value={f.key}>
                {f.label.length > 70 ? `${f.label.slice(0, 70)}...` : f.label}
              </option>
            ))}
        </optgroup>
      ))}
    </select>
  );
}

function FilterRow({
  filter,
  field,
  onChange,
  onRemove,
}: {
  filter: ReportFilter;
  field: ReportField | undefined;
  onChange: (patch: Partial<ReportFilter>) => void;
  onRemove: () => void;
}) {
  const ops = field ? opsForKind(field.kind) : [filter.op];
  const options = field?.options ?? [];
  const selected = Array.isArray(filter.value) ? filter.value : filter.value ? [String(filter.value)] : [];
  const needsValue = !UNARY_FILTER_OPS.includes(filter.op);
  const isGrade = field?.kind === "grade";
  const opLabel = (op: FilterOp) => (isGrade && op === "lte" ? "grade at most" : isGrade && op === "gte" ? "grade at least" : OP_LABELS[op]);

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-stone-200 p-2">
      <span className="text-xs font-semibold text-stone-800">{field?.label ?? "Removed question"}</span>
      <select
        value={filter.op}
        onChange={(e) => onChange({ op: e.target.value as FilterOp, value: e.target.value === "in" ? [] : null })}
        className={selectClass}
      >
        {ops.map((op) => (
          <option key={op} value={op}>
            {opLabel(op)}
          </option>
        ))}
      </select>
      {needsValue && filter.op === "in" && options.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {options.map((o) => {
            const on = selected.includes(o.value);
            return (
              <FilterChip
                key={o.value}
                active={on}
                onClick={() => onChange({ value: on ? selected.filter((v) => v !== o.value) : [...selected, o.value] })}
              >
                {o.label.length > 40 ? `${o.label.slice(0, 40)}...` : o.label}
              </FilterChip>
            );
          })}
        </div>
      )}
      {needsValue && filter.op === "eq" && options.length > 0 && (
        <select value={selected[0] ?? ""} onChange={(e) => onChange({ value: e.target.value })} className={selectClass}>
          <option value="">Choose...</option>
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      )}
      {needsValue && (options.length === 0 || !["in", "eq"].includes(filter.op)) && (
        <input
          type={field?.kind === "number" || field?.kind === "grade" ? "number" : "text"}
          value={Array.isArray(filter.value) ? filter.value.join(", ") : String(filter.value ?? "")}
          onChange={(e) => onChange({ value: e.target.value })}
          placeholder={filter.op === "in" ? "Values, separated by commas" : "Value"}
          className={inputClass + " w-40"}
        />
      )}
      <button
        type="button"
        aria-label="Remove filter"
        onClick={onRemove}
        className="ml-auto rounded-full p-1 text-stone-500 hover:bg-stone-100 hover:text-stone-900"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
