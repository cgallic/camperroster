"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button, Notice, Panel, inputClass, selectClass } from "@/components/ui";

export type OnFileAudienceKey = "returning_families" | "all_families" | "past_volunteers";

const AUDIENCES: { key: OnFileAudienceKey; label: string }[] = [
  { key: "returning_families", label: "Returning families who haven't registered yet" },
  { key: "all_families", label: "All families on file" },
  { key: "past_volunteers", label: "Past volunteers not yet registered" },
];

type Template = { id: string; code: string; name: string };
type Preview = {
  audienceLabel: string;
  recipients: { email: string; name?: string | null; context?: string | null }[];
  formLinks: { label: string; url: string }[];
};

/**
 * Builds a draft for people on file (past-season families and volunteers).
 * Like every other list, it only creates a draft on the review queue; nothing
 * is sent until someone approves it there.
 */
export default function ComposeOnFile({
  templates,
  initialAudience,
  initialFormLink,
}: {
  templates: Template[];
  initialAudience: OnFileAudienceKey | null;
  initialFormLink: boolean;
}) {
  const router = useRouter();
  const [audience, setAudience] = useState<OnFileAudienceKey>(initialAudience ?? "returning_families");
  const [formLink, setFormLink] = useState(initialFormLink);
  const [templateCode, setTemplateCode] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [preview, setPreview] = useState<Preview | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const query = () => {
    const params = new URLSearchParams({ audience });
    if (formLink) params.set("formLink", "1");
    return params.toString();
  };

  const loadPreview = useCallback(async (q: string) => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/mail/audience?${q}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || "Could not build that list");
      setPreview({ audienceLabel: json.audienceLabel, recipients: json.recipients ?? [], formLinks: json.formLinks ?? [] });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }, []);

  // Arriving from /admin/returning with an audience picked: show who it is.
  useEffect(() => {
    if (!initialAudience) return;
    const params = new URLSearchParams({ audience: initialAudience });
    if (initialFormLink) params.set("formLink", "1");
    void loadPreview(params.toString());
  }, [initialAudience, initialFormLink, loadPreview]);

  const reset = () => {
    setPreview(null);
    setConfirming(false);
  };

  const ownWords = templateCode === "";
  const ready = ownWords ? subject.trim() !== "" && body.trim() !== "" : true;

  const createDraft = async () => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const payload: Record<string, unknown> = { query: query() };
      if (ownWords) {
        payload.subject = subject.trim();
        payload.body = body;
      } else {
        payload.templateCode = templateCode;
      }
      const res = await fetch("/api/mail/audience", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || "Could not build that draft");
      setNotice(
        `Draft created for ${json.message?.recipients?.length ?? preview?.recipients.length ?? 0} recipients. It is waiting below under "Awaiting review" and will not send until you approve it.`,
      );
      setConfirming(false);
      setSubject("");
      setBody("");
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const count = preview?.recipients.length ?? 0;

  return (
    <Panel
      title="Email people on file"
      description="Write to last season's families and volunteers, or every family on file. This only creates a draft on the review queue below; it goes out only after you approve it, at the time you set."
    >
      <div className="space-y-4">
        {error && <Notice tone="error">{error}</Notice>}
        {notice && <Notice tone="ok">{notice}</Notice>}

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="font-mono text-[10px] font-bold uppercase text-stone-500">Audience</span>
            <select
              value={audience}
              onChange={(e) => {
                setAudience(e.target.value as OnFileAudienceKey);
                reset();
              }}
              className={selectClass + " mt-1 w-full"}
            >
              {AUDIENCES.map((a) => (
                <option key={a.key} value={a.key}>
                  {a.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="font-mono text-[10px] font-bold uppercase text-stone-500">Message</span>
            <select value={templateCode} onChange={(e) => setTemplateCode(e.target.value)} className={selectClass + " mt-1 w-full"}>
              <option value="">Write my own</option>
              {templates.map((t) => (
                <option key={t.id} value={t.code}>
                  Template: {t.name}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label className="flex items-center gap-2 text-xs text-stone-600">
          <input
            type="checkbox"
            checked={formLink}
            onChange={(e) => {
              setFormLink(e.target.checked);
              reset();
            }}
            className="h-4 w-4 accent-forest-800"
          />
          Include the registration form link
          {audience === "past_volunteers" ? " (adult and teen volunteer forms)" : " (returning family form)"}
        </label>

        {ownWords && (
          <div className="space-y-3">
            <input
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Subject"
              className={inputClass + " w-full"}
            />
            <textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              rows={8}
              placeholder={"Write the letter. {{form_link}} is replaced with the form link; otherwise it is added at the end."}
              className={inputClass + " w-full font-body leading-relaxed"}
            />
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" disabled={busy} onClick={() => loadPreview(query())}>
            Preview recipients
          </Button>
          <Button variant="primary" disabled={busy || !preview || count === 0 || !ready} onClick={() => setConfirming(true)}>
            Create draft for review
          </Button>
          <Link href="/admin/exports" className="text-xs font-semibold text-forest-800 underline underline-offset-2">
            Or build a list from this season&apos;s filters
          </Link>
        </div>
        {!preview && <p className="text-xs text-stone-500">Preview the recipients first; the draft uses that list.</p>}

        {preview && (
          <div className="rounded-xl border border-stone-200 bg-stone-50 p-4">
            <p className="text-sm font-semibold text-stone-800">{preview.audienceLabel}</p>
            {preview.formLinks.length > 0 && (
              <ul className="mt-1 text-xs text-stone-600">
                {preview.formLinks.map((l) => (
                  <li key={l.url}>
                    {l.label}: <span className="font-mono">{l.url}</span>
                  </li>
                ))}
              </ul>
            )}
            <ul className="mt-2 max-h-48 space-y-0.5 overflow-auto text-xs text-stone-600">
              {preview.recipients.map((r) => (
                <li key={r.email} className="font-mono">
                  {r.name ? `${r.name} — ` : ""}
                  {r.email}
                  {r.context ? <span className="text-stone-500"> · {r.context}</span> : null}
                </li>
              ))}
              {preview.recipients.length === 0 && <li>Nobody on this list has an email address on file.</li>}
            </ul>
          </div>
        )}

        {confirming && preview && (
          <div className="space-y-2 rounded-xl border border-sun-100 bg-sun-50 p-4 text-sm text-stone-800">
            <p>
              Put a draft addressed to <b>{count} recipient{count === 1 ? "" : "s"}</b> on the review queue? Nothing is
              sent yet: you still read it and press &ldquo;Approve &amp; schedule&rdquo; below.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button variant="primary" size="sm" disabled={busy} onClick={createDraft}>
                Yes, create the draft
              </Button>
              <Button variant="secondary" size="sm" disabled={busy} onClick={() => setConfirming(false)}>
                Not yet
              </Button>
            </div>
          </div>
        )}
      </div>
    </Panel>
  );
}
