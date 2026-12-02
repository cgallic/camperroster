"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { PersonKind, UploadSlot } from "./data";

/**
 * Staff upload on someone's behalf: a paper form handed in at the office, a
 * clearance emailed to the director. The file lands as 'submitted' and goes
 * through the same review queue as a family's own upload.
 */
export default function UploadSlotsClient({
  personId,
  kind,
  slots,
}: {
  personId: string;
  kind: PersonKind;
  slots: UploadSlot[];
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [active, setActive] = useState<UploadSlot | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

  if (slots.length === 0) return null;

  function pick(slot: UploadSlot) {
    setActive(slot);
    setMessage(null);
    inputRef.current?.click();
  }

  async function onFiles(files: FileList | null) {
    const slot = active;
    if (!slot || !files || files.length === 0) return;
    const form = new FormData();
    if (slot.recordId) form.set("recordId", slot.recordId);
    else {
      form.set("documentTypeId", slot.typeId);
      form.set("personId", personId);
      form.set("personKind", kind === "camper" ? "camper" : "staff");
    }
    const list = Array.from(files);
    if (slot.isInsurance && list.length >= 2) {
      form.set("front", list[0]);
      form.set("back", list[1]);
    } else {
      form.set("file", list[0]);
    }
    setBusy(true);
    try {
      const res = await fetch("/api/documents/upload", { method: "POST", body: form });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        const reasons = Array.isArray(body.reasons) ? ` ${body.reasons.join(" ")}` : "";
        setMessage({ tone: "error", text: `${body.error ?? "Upload failed."}${reasons}` });
      } else {
        setMessage({ tone: "ok", text: `${slot.typeName} uploaded. It is now in the review queue.` });
        router.refresh();
      }
    } catch {
      setMessage({ tone: "error", text: "Upload failed. Check your connection and try again." });
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div className="mt-2 space-y-1.5">
      <input
        ref={inputRef}
        type="file"
        accept="application/pdf,image/jpeg,image/png"
        multiple={!!active?.isInsurance}
        className="hidden"
        onChange={(e) => onFiles(e.target.files)}
      />
      <div className="flex flex-wrap justify-end gap-1.5 sm:justify-start">
        {slots.map((slot) => (
          <button
            key={slot.typeId}
            type="button"
            disabled={busy}
            onClick={() => pick(slot)}
            title={slot.isInsurance ? "Pick a PDF, or the front and back photos together" : undefined}
            className="rounded-full border border-forest-600 bg-white px-2.5 py-0.5 text-[11px] font-semibold text-forest-800 hover:bg-forest-50 disabled:opacity-50"
          >
            {busy && active?.typeId === slot.typeId ? "Uploading…" : `Upload ${slot.typeName}`}
          </button>
        ))}
      </div>
      {message && (
        <p className={`text-[11px] font-semibold ${message.tone === "ok" ? "text-forest-700" : "text-alert-red"}`}>
          {message.text}
        </p>
      )}
    </div>
  );
}
