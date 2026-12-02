"use client";

import { useEffect, useState } from "react";
import { Loader2, Pencil, Pill, Plus, Square, X } from "lucide-react";
import { safeApiMessage } from "@/lib/operations";

type RosterEntry = { registrationId: string; camperId: string; camperName: string; grade: number | null; sessionName: string | null; sessionStart: string | null; sessionEnd: string | null };
type Order = {
  id: string; camperId: string; camperName: string; medicationName: string; dosage: string; route: string | null;
  times: string[]; timezone: string; startDate: string; endDate: string; source: "prescribed" | "parent_supplied";
  prescriber: string | null; notes: string | null; status: "active" | "stopped"; stoppedAt: string | null;
};
type Draft = {
  camperId: string; medicationName: string; dosage: string; route: string; times: string;
  startDate: string; endDate: string; source: "prescribed" | "parent_supplied"; prescriber: string; notes: string;
};

const EMPTY: Draft = { camperId: "", medicationName: "", dosage: "", route: "By mouth", times: "08:00", startDate: "", endDate: "", source: "prescribed", prescriber: "", notes: "" };
const input = "w-full rounded-xl border-2 border-stone-200 px-3 py-2 text-sm focus:border-forest-700 outline-none";

function browserZone() {
  try { return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"; } catch { return "UTC"; }
}

/**
 * Medication orders: the nurse or director adds what a registered camper takes,
 * and the eMAR below gets one dose per scheduled time per day. Editing or
 * stopping an order changes only the doses still to come.
 */
export default function MedicationOrders({ onChanged }: { onChanged: () => void }) {
  const [roster, setRoster] = useState<RosterEntry[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ id: string | null; draft: Draft } | null>(null);
  const [saving, setSaving] = useState(false);
  const [showStopped, setShowStopped] = useState(false);

  async function load() {
    try {
      const response = await fetch("/api/nurse/medications", { cache: "no-store" });
      const payload = await response.json();
      if (!response.ok) throw new Error(safeApiMessage(payload, "Could not load medication orders."));
      setRoster(payload.roster || []);
      setOrders(payload.medications || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load medication orders.");
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => { void load(); }, []);

  function startNew() {
    setError(null);
    setEditing({ id: null, draft: { ...EMPTY } });
  }
  function startEdit(order: Order) {
    setError(null);
    setEditing({
      id: order.id,
      draft: {
        camperId: order.camperId, medicationName: order.medicationName, dosage: order.dosage, route: order.route ?? "",
        times: order.times.join(", "), startDate: order.startDate, endDate: order.endDate, source: order.source,
        prescriber: order.prescriber ?? "", notes: order.notes ?? "",
      },
    });
  }
  function pickCamper(camperId: string) {
    if (!editing) return;
    const entry = roster.find((r) => r.camperId === camperId);
    setEditing({
      ...editing,
      draft: {
        ...editing.draft,
        camperId,
        // A new order defaults to the camper's session dates.
        startDate: editing.draft.startDate || entry?.sessionStart || "",
        endDate: editing.draft.endDate || entry?.sessionEnd || "",
      },
    });
  }
  const set = (patch: Partial<Draft>) => editing && setEditing({ ...editing, draft: { ...editing.draft, ...patch } });

  async function save() {
    if (!editing || saving) return;
    setSaving(true);
    setError(null);
    const d = editing.draft;
    const body = {
      ...(editing.id ? { id: editing.id, action: "update" } : {}),
      camperId: d.camperId, medicationName: d.medicationName, dosage: d.dosage, route: d.route,
      times: d.times.split(",").map((t) => t.trim()).filter(Boolean), timezone: browserZone(),
      startDate: d.startDate, endDate: d.endDate, source: d.source, prescriber: d.prescriber, notes: d.notes,
    };
    try {
      const response = await fetch("/api/nurse/medications", {
        method: editing.id ? "PATCH" : "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(safeApiMessage(payload, "The medication was not saved."));
      setEditing(null);
      await load();
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "The medication was not saved.");
    } finally {
      setSaving(false);
    }
  }

  async function stop(order: Order) {
    if (saving || !window.confirm(`Stop ${order.medicationName} for ${order.camperName}? Upcoming doses that were not given will be removed.`)) return;
    setSaving(true);
    setError(null);
    try {
      const response = await fetch("/api/nurse/medications", {
        method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: order.id, action: "stop" }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(safeApiMessage(payload, "The medication was not stopped."));
      await load();
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "The medication was not stopped.");
    } finally {
      setSaving(false);
    }
  }

  const visible = orders.filter((o) => showStopped || o.status === "active");

  return (
    <section className="bg-white rounded-3xl border-2 border-stone-200 p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display font-black text-xl text-stone-900 flex items-center gap-2"><Pill className="w-5 h-5 text-forest-800" />Medication orders</h2>
          <p className="text-xs text-stone-600">Each order schedules its doses on the eMAR for every day from its start to its end date.</p>
        </div>
        <div className="flex items-center gap-3">
          <label className="text-xs font-bold text-stone-600 flex items-center gap-1.5"><input type="checkbox" checked={showStopped} onChange={(e) => setShowStopped(e.target.checked)} />Show stopped</label>
          <button type="button" onClick={startNew} disabled={loading || roster.length === 0} className="px-4 py-2 rounded-full bg-forest-800 hover:bg-forest-900 text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"><Plus className="w-4 h-4" />Add medication</button>
        </div>
      </div>

      {error && <p role="alert" className="text-sm font-semibold text-rose-800">{error}</p>}
      {!loading && roster.length === 0 && <p className="text-sm text-stone-500">No campers are registered for a session at this camp yet.</p>}

      {editing && (
        <div className="rounded-2xl border-2 border-forest-200 bg-forest-50/40 p-4 space-y-3">
          <div className="flex items-center justify-between"><b className="text-sm text-stone-900">{editing.id ? "Edit medication" : "New medication"}</b><button type="button" onClick={() => setEditing(null)} aria-label="Cancel" className="text-stone-500 hover:text-stone-900"><X className="w-4 h-4" /></button></div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="text-xs font-bold text-stone-700 sm:col-span-2">Camper
              <select className={input} value={editing.draft.camperId} disabled={Boolean(editing.id)} onChange={(e) => pickCamper(e.target.value)}>
                <option value="">Choose a registered camper…</option>
                {roster.map((r) => <option key={r.registrationId} value={r.camperId}>{r.camperName}{r.sessionName ? ` — ${r.sessionName}` : ""}</option>)}
              </select>
            </label>
            <label className="text-xs font-bold text-stone-700">Medication<input className={input} value={editing.draft.medicationName} onChange={(e) => set({ medicationName: e.target.value })} placeholder="e.g. Cetirizine" /></label>
            <label className="text-xs font-bold text-stone-700">Dose<input className={input} value={editing.draft.dosage} onChange={(e) => set({ dosage: e.target.value })} placeholder="e.g. 10 mg / 1 tablet" /></label>
            <label className="text-xs font-bold text-stone-700">Route<input className={input} value={editing.draft.route} onChange={(e) => set({ route: e.target.value })} placeholder="By mouth, inhaled, topical…" /></label>
            <label className="text-xs font-bold text-stone-700">Times each day<input className={input} value={editing.draft.times} onChange={(e) => set({ times: e.target.value })} placeholder="08:00, 20:00" /></label>
            <label className="text-xs font-bold text-stone-700">Start date<input type="date" className={input} value={editing.draft.startDate} onChange={(e) => set({ startDate: e.target.value })} /></label>
            <label className="text-xs font-bold text-stone-700">End date<input type="date" className={input} value={editing.draft.endDate} onChange={(e) => set({ endDate: e.target.value })} /></label>
            <label className="text-xs font-bold text-stone-700">Supplied by
              <select className={input} value={editing.draft.source} onChange={(e) => set({ source: e.target.value as Draft["source"] })}>
                <option value="prescribed">Prescribed</option>
                <option value="parent_supplied">Parent-supplied (over the counter)</option>
              </select>
            </label>
            <label className="text-xs font-bold text-stone-700">Prescriber<input className={input} value={editing.draft.prescriber} onChange={(e) => set({ prescriber: e.target.value })} placeholder="Optional" /></label>
            <label className="text-xs font-bold text-stone-700 sm:col-span-2">Notes<textarea className={input} rows={2} value={editing.draft.notes} onChange={(e) => set({ notes: e.target.value })} placeholder="With food, hold if…" /></label>
          </div>
          <p className="text-[11px] text-stone-500">Times are in this device&apos;s time zone ({browserZone()}).{editing.id ? " Saving replaces upcoming doses that were not given yet." : ""}</p>
          <button type="button" onClick={save} disabled={saving} className="px-5 py-2.5 rounded-full bg-forest-800 hover:bg-forest-900 text-white text-xs font-bold flex items-center gap-2 disabled:opacity-50">{saving && <Loader2 className="w-4 h-4 animate-spin" />}{editing.id ? "Save changes" : "Add and schedule doses"}</button>
        </div>
      )}

      {loading ? (
        <p className="text-sm text-stone-500 flex items-center gap-2"><Loader2 className="w-4 h-4 animate-spin" />Loading orders…</p>
      ) : visible.length === 0 ? (
        <p className="text-sm text-stone-500">No {showStopped ? "" : "active "}medication orders.</p>
      ) : (
        <ul className="divide-y divide-stone-200">
          {visible.map((o) => (
            <li key={o.id} className="py-3 flex flex-wrap items-start justify-between gap-3">
              <div className="text-sm">
                <b className="text-stone-900">{o.camperName}</b> · {o.medicationName} <span className="text-stone-600">{o.dosage}{o.route ? ` · ${o.route}` : ""}</span>
                <p className="text-xs text-stone-500">{o.times.join(", ")} daily · {o.startDate} to {o.endDate} · {o.source === "parent_supplied" ? "Parent-supplied" : "Prescribed"}{o.prescriber ? ` by ${o.prescriber}` : ""}{o.status === "stopped" ? ` · Stopped${o.stoppedAt ? ` ${new Date(o.stoppedAt).toLocaleString()}` : ""}` : ""}</p>
                {o.notes && <p className="text-xs text-stone-600 mt-1">{o.notes}</p>}
              </div>
              {o.status === "active" && (
                <div className="flex gap-2">
                  <button type="button" onClick={() => startEdit(o)} disabled={saving} className="px-3 py-1.5 rounded-full border-2 border-stone-200 text-xs font-bold text-stone-700 flex items-center gap-1 hover:border-stone-400"><Pencil className="w-3.5 h-3.5" />Edit</button>
                  <button type="button" onClick={() => stop(o)} disabled={saving} className="px-3 py-1.5 rounded-full border-2 border-rose-200 text-xs font-bold text-rose-800 flex items-center gap-1 hover:border-rose-400"><Square className="w-3.5 h-3.5" />Stop</button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
