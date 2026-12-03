"use client";

import { useState } from "react";
import { AlertTriangle, CheckCircle2, Clock, FileUp, Loader2 } from "lucide-react";
import type { FamilyChecklistItem } from "@/lib/family-documents";

const MAX_BYTES = 12 * 1024 * 1024;
const ACCEPT = "application/pdf,image/jpeg,image/png";

const BADGE: Record<string, string> = {
  approved: "bg-emerald-100 text-emerald-900",
  submitted: "bg-sky-100 text-sky-900",
  rejected: "bg-rose-100 text-rose-900",
  expired: "bg-amber-100 text-amber-900",
  missing: "bg-stone-100 text-stone-700",
};

export default function FamilyDocumentsClient({ token, initial }: { token: string; initial: FamilyChecklistItem[] }) {
  const [items, setItems] = useState(initial);

  async function refresh() {
    const res = await fetch(`/api/docs/${encodeURIComponent(token)}`, { cache: "no-store" });
    const body = await res.json().catch(() => null);
    if (res.ok && Array.isArray(body?.items)) setItems(body.items);
  }

  if (items.length === 0) {
    return <p className="rounded-2xl border-2 border-dashed border-stone-300 p-8 text-center text-sm text-stone-600">The camp has not listed any documents for campers yet.</p>;
  }

  return (
    <ul className="space-y-4">
      {items.map((item) => <DocumentRow key={item.typeId} token={token} item={item} onSaved={refresh} />)}
    </ul>
  );
}

function DocumentRow({ token, item, onSaved }: { token: string; item: FamilyChecklistItem; onSaved: () => Promise<void> }) {
  const [file, setFile] = useState<File | null>(null);
  const [front, setFront] = useState<File | null>(null);
  const [back, setBack] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [replacing, setReplacing] = useState(false);

  async function keep() {
    if (busy) return;
    setBusy(true);
    setError(null);
    const form = new FormData();
    form.set("documentTypeId", item.typeId);
    form.set("keep", "1");
    try {
      const res = await fetch(`/api/docs/${encodeURIComponent(token)}`, { method: "POST", body: form });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body?.error ?? "That did not go through.");
      await onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "That did not go through.");
    } finally {
      setBusy(false);
    }
  }

  const chosen = [file, front, back].filter(Boolean) as File[];
  const tooBig = chosen.find((f) => f.size > MAX_BYTES);
  const ready = item.isInsurance ? Boolean(file || (front && back)) : Boolean(file);

  async function upload() {
    if (!ready || busy) return;
    if (tooBig) { setError(`${tooBig.name} is larger than 12 MB.`); return; }
    setBusy(true);
    setError(null);
    setDone(false);
    const form = new FormData();
    form.set("documentTypeId", item.typeId);
    if (file) form.set("file", file);
    if (item.isInsurance && front) form.set("front", front);
    if (item.isInsurance && back) form.set("back", back);
    try {
      const res = await fetch(`/api/docs/${encodeURIComponent(token)}`, { method: "POST", body: form });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        const reasons = Array.isArray(body?.reasons) ? ` ${body.reasons.join(" ")}` : "";
        throw new Error(`${body?.error ?? "The upload did not go through."}${reasons}`);
      }
      setFile(null); setFront(null); setBack(null);
      setDone(true);
      await onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "The upload did not go through.");
    } finally {
      setBusy(false);
    }
  }

  // Nothing on file and nothing for the family to do: say so instead of "Missing".
  const waived = item.waived && item.status === "missing";
  const officeHandled = !waived && !item.canUpload && item.status === "missing";
  const badge = waived ? "Not needed" : officeHandled ? "Camp office" : item.statusLabel;

  return (
    <li className="bg-white rounded-3xl border-2 border-stone-200 p-5 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-bold text-stone-900">{item.name}{item.required || waived ? "" : <span className="text-xs font-semibold text-stone-500"> (optional)</span>}</h2>
          {item.description && <p className="text-xs text-stone-600 mt-1 whitespace-pre-line">{item.description}</p>}
        </div>
        <span className={`text-[10px] font-black uppercase px-2.5 py-1 rounded-full ${BADGE[item.status] ?? BADGE.missing}`}>{badge}</span>
      </div>

      {item.status === "rejected" && (
        <p className="text-xs text-rose-900 bg-rose-50 border border-rose-200 rounded-xl p-3 flex gap-2"><AlertTriangle className="w-4 h-4 shrink-0" />The office asked for a new copy{item.rejectionReason ? `: ${item.rejectionReason}` : "."}</p>
      )}
      {item.status === "approved" && <p className="text-xs text-emerald-900 flex items-center gap-1.5"><CheckCircle2 className="w-4 h-4" />Approved by the camp office. Nothing more is needed.</p>}
      {item.status === "submitted" && <p className="text-xs text-sky-900 flex items-center gap-1.5"><Clock className="w-4 h-4" />Received and waiting for the office to review. Upload again only to replace it.</p>}

      {waived ? (
        <p className="text-xs text-stone-600">Not needed for this camper, based on the answers on your form.</p>
      ) : item.canUpload && item.onFile && !replacing ? (
        <div className="space-y-2 rounded-xl border border-forest-200 bg-forest-50 p-3">
          <p className="text-xs text-forest-900">
            We have the one you sent {item.onFile.year ? `in ${item.onFile.year}` : "last year"}. Is it still valid?
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={keep} disabled={busy} className="px-4 py-2 rounded-full bg-forest-800 hover:bg-forest-900 text-white text-xs font-bold flex items-center gap-2 disabled:opacity-50">
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}Still valid, keep it
            </button>
            <button type="button" onClick={() => setReplacing(true)} disabled={busy} className="px-4 py-2 rounded-full border-2 border-stone-300 bg-white text-stone-800 text-xs font-bold flex items-center gap-2 disabled:opacity-50">
              <FileUp className="w-4 h-4" />Upload a new one
            </button>
          </div>
          {error && <p role="alert" className="text-xs font-semibold text-rose-800">{error}</p>}
        </div>
      ) : item.canUpload ? (
        <div className="space-y-2">
          {item.isInsurance ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs font-bold text-stone-700">
              <label>Card front (photo)<input type="file" accept="image/jpeg,image/png" onChange={(e) => setFront(e.target.files?.[0] ?? null)} className="block w-full text-xs mt-1" /></label>
              <label>Card back (photo)<input type="file" accept="image/jpeg,image/png" onChange={(e) => setBack(e.target.files?.[0] ?? null)} className="block w-full text-xs mt-1" /></label>
              <label className="sm:col-span-2">Or one PDF with both sides<input type="file" accept="application/pdf" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="block w-full text-xs mt-1" /></label>
            </div>
          ) : (
            <input type="file" accept={ACCEPT} onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="block w-full text-xs" aria-label={`File for ${item.name}`} />
          )}
          <button type="button" onClick={upload} disabled={!ready || busy} className="px-4 py-2 rounded-full bg-forest-800 hover:bg-forest-900 text-white text-xs font-bold flex items-center gap-2 disabled:opacity-50">
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileUp className="w-4 h-4" />}Upload
          </button>
          {done && <p className="text-xs font-semibold text-emerald-800">Uploaded. The office will review it.</p>}
          {error && <p role="alert" className="text-xs font-semibold text-rose-800">{error}</p>}
        </div>
      ) : item.status !== "approved" ? (
        <p className="text-xs text-stone-500">The camp office handles this. Nothing to upload here.</p>
      ) : null}
    </li>
  );
}
