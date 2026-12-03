"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Badge,
  Button,
  DataTable,
  Drawer,
  SectionHeader,
  humanizeStatus,
  inputClass,
  toneFor,
  type Column,
} from "@/components/ui";
import {
  matchesIntakeSearch,
  searchableAnswerText,
  type CustomIntakeRow,
  type IntakeKind,
  type RegistrationIntakeRow,
  type VolunteerIntakeRow,
} from "@/lib/intake";
import { describeFlag, type RaisedFlag } from "@/lib/form-flags";
import { familyEmailDraftHref, type ReviewDecision, type ReviewStatus } from "@/lib/camper-review";
import { decideHeldCamper, loadSubmissionDetail, markFlagsReviewed, type SubmissionDetail } from "./actions";

/** Flagged answers on a row, waiting for someone to review them. */
export type IntakeFlags = { submissionId: string; flags: RaisedFlag[] };
export type Flagged<T> = T & { flags?: IntakeFlags };
/** A camper row, with leadership's review when the camper was held for flagged answers. */
export type HeldCamper = Flagged<RegistrationIntakeRow> & { review?: ReviewStatus | null };

const DATE_FORMAT = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

function submittedDate(value: string): string {
  return value ? DATE_FORMAT.format(new Date(value)) : "Unknown";
}

function contact(email: string, phone: string) {
  return (
    <span className="space-y-0.5">
      {email && <a className="block font-semibold text-forest-900 underline underline-offset-2" href={`mailto:${email}`}>{email}</a>}
      {phone && <a className="block text-xs text-stone-500" href={`tel:${phone}`}>{phone}</a>}
      {!email && !phone && <span className="text-stone-400">No contact details</span>}
    </span>
  );
}

/**
 * The "Flagged" badge with its reasons. Mark reviewed records who looked and
 * when; it does not accept or decline anyone.
 */
function FlagNote({ flags }: { flags?: IntakeFlags }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!flags || flags.flags.length === 0) return null;
  const review = async () => {
    setBusy(true);
    setError(null);
    try {
      const result = await markFlagsReviewed(flags.submissionId);
      if (!result.ok) setError(result.message);
      router.refresh();
    } catch {
      setError("That didn't save. Reload the page and try again.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <span className="mt-2 block rounded-xl border border-alert-red-border bg-alert-red-bg p-2 text-xs text-alert-red">
      <span className="flex flex-wrap items-center gap-2">
        <Badge tone="overdue">Flagged</Badge>
        <Button size="sm" variant="secondary" onClick={review} disabled={busy}>
          {busy ? "Saving..." : "Mark reviewed"}
        </Button>
      </span>
      <span className="mt-1 block space-y-0.5">
        {flags.flags.map((flag, index) => (
          <span key={`${flag.field_key}-${index}`} className="block whitespace-pre-wrap">{describeFlag(flag)}</span>
        ))}
      </span>
      {error && <span className="mt-1 block font-semibold">{error}</span>}
    </span>
  );
}

type Viewing = { kind: "registration" | "volunteer"; id: string; name: string };

/** The row's name, as a button that opens every answer on the form. */
function OpenAnswers({ name, onOpen }: { name: string; onOpen: () => void }) {
  return (
    <button type="button" onClick={onOpen} className="block text-left font-bold text-stone-900 underline decoration-stone-300 underline-offset-2 hover:decoration-forest-800">
      {name}
    </button>
  );
}

function registrationColumns(
  onDecide: (row: HeldCamper, decision: ReviewDecision) => void,
  onOpen: (row: HeldCamper) => void,
): Column<HeldCamper>[] {
  return [
    {
      key: "camper",
      header: "Camper",
      primary: true,
      cell: (row) => (
        <span>
          <OpenAnswers name={row.camperName} onOpen={() => onOpen(row)} />
          <span className="text-xs text-stone-500">Guardian: {row.guardianName}</span>
          {row.review === "needs_review" && (
            <span className="mt-1 block"><Badge tone="pending">Needs review</Badge></span>
          )}
          <FlagNote flags={row.flags} />
        </span>
      ),
    },
    { key: "contact", header: "Guardian contact", cell: (row) => contact(row.guardianEmail, row.guardianPhone) },
    { key: "session", header: "Session", cell: (row) => row.sessionName || "No session" },
    { key: "status", header: "Status", cell: (row) => <Badge tone={toneFor(row.status)}>{humanizeStatus(row.status || "unknown")}</Badge> },
    { key: "plan", header: "Payment plan", cell: (row) => humanizeStatus(row.paymentPlan || "not selected") },
    { key: "date", header: "Submitted", cell: (row) => submittedDate(row.submittedAt) },
    {
      key: "decision",
      header: "Decision",
      cell: (row) => {
        if (row.review === "needs_review") {
          return (
            <span className="flex flex-wrap gap-1.5">
              <Button size="sm" variant="primary" onClick={() => onDecide(row, "accepted")}>Accept</Button>
              <Button size="sm" variant="secondary" onClick={() => onDecide(row, "not_accepted")}>Not accepted</Button>
            </span>
          );
        }
        if (row.review === "accepted" || row.review === "not_accepted") {
          const draft = familyEmailDraftHref(row.guardianEmail, row.camperName);
          return (
            <span className="space-y-1">
              <Badge tone={toneFor(row.review)}>{humanizeStatus(row.review)}</Badge>
              {draft && <a href={draft} className="block text-xs font-semibold text-forest-900 underline underline-offset-2">Draft email to family</a>}
            </span>
          );
        }
        return null;
      },
    },
  ];
}

/** The confirm step for a held camper. Nothing is emailed either way. */
function CamperDecisionDrawer({
  target,
  onClose,
  onDone,
}: {
  target: { row: HeldCamper; decision: ReviewDecision } | null;
  onClose: () => void;
  onDone: (row: HeldCamper, decision: ReviewDecision, notice: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => setError(null), [target]);
  if (!target) return null;
  const { row, decision } = target;
  const accepting = decision === "accepted";

  const confirm = async () => {
    setBusy(true);
    setError(null);
    try {
      const result = await decideHeldCamper(row.id, decision);
      if (!result.ok) throw new Error(result.message);
      onDone(row, decision, `${row.camperName}: ${result.message}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "That didn't save. Reload the page and try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Drawer
      open
      onClose={onClose}
      title={accepting ? `Accept ${row.camperName}?` : `Mark ${row.camperName} not accepted?`}
      subtitle={`Guardian: ${row.guardianName}`}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="quiet" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button variant="primary" onClick={confirm} disabled={busy}>
            {busy ? "Saving..." : accepting ? "Accept" : "Mark not accepted"}
          </Button>
        </div>
      }
    >
      <p className="text-sm text-stone-700">
        {accepting
          ? "This places the camper in a matching cabin, or on the waitlist if no cabin has a bed. No email is sent."
          : "This marks the registration not accepted. No email is sent and the invoice is not changed."}
      </p>
      {error && <p className="mt-3 text-sm font-semibold text-alert-red">{error}</p>}
    </Drawer>
  );
}

type Decision = "accepted" | "not_accepted";

type AcceptancePreview = {
  subject: string;
  body: string;
  recipients: Array<{ email: string; name?: string | null; cc?: boolean }>;
  problems: string[];
};

function volunteerColumns(
  onDecide: (row: VolunteerIntakeRow, decision: Decision) => void,
  onOpen: (row: VolunteerIntakeRow) => void,
): Column<Flagged<VolunteerIntakeRow>>[] {
  return [
    {
      key: "applicant",
      header: "Applicant",
      primary: true,
      cell: (row) => (
        <span>
          <OpenAnswers name={row.applicantName} onOpen={() => onOpen(row)} />
          <FlagNote flags={row.flags} />
        </span>
      ),
    },
    { key: "contact", header: "Contact", cell: (row) => contact(row.email, row.phone) },
    { key: "role", header: "Role", cell: (row) => row.role },
    { key: "status", header: "Application", cell: (row) => <Badge tone={toneFor(row.status)}>{humanizeStatus(row.status || "unknown")}</Badge> },
    { key: "background", header: "Background", cell: (row) => <Badge tone={toneFor(row.backgroundStatus)}>{humanizeStatus(row.backgroundStatus || "not started")}</Badge> },
    { key: "date", header: "Submitted", cell: (row) => submittedDate(row.submittedAt) },
    {
      key: "decision",
      header: "Decision",
      cell: (row) => (
        <span className="flex flex-wrap gap-1.5">
          {row.status !== "accepted" && (
            <Button size="sm" variant="primary" onClick={() => onDecide(row, "accepted")}>Accept</Button>
          )}
          {row.status !== "not_accepted" && (
            <Button size="sm" variant="secondary" onClick={() => onDecide(row, "not_accepted")}>Not accepted</Button>
          )}
        </span>
      ),
    },
  ];
}

/** The confirm step: shows exactly who gets the acceptance email and what it says. */
function DecisionDrawer({
  target,
  onClose,
  onDone,
}: {
  target: { row: VolunteerIntakeRow; decision: Decision } | null;
  onClose: () => void;
  onDone: (id: string, status: Decision, notice: string) => void;
}) {
  const [preview, setPreview] = useState<AcceptancePreview | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const previewId = target?.decision === "accepted" ? target.row.id : null;
  useEffect(() => {
    setPreview(null);
    setError(null);
    if (!previewId) return;
    let live = true;
    fetch(`/api/admin/volunteers/${previewId}/decision`)
      .then(async (res) => {
        const json = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(json?.error || "Could not load the email.");
        if (live) setPreview(json as AcceptancePreview);
      })
      .catch((e) => live && setError(e instanceof Error ? e.message : String(e)));
    return () => {
      live = false;
    };
  }, [previewId, target]);

  if (!target) return null;
  const { row, decision } = target;
  const accepting = decision === "accepted";
  const to = preview?.recipients.filter((r) => !r.cc) ?? [];
  const cc = preview?.recipients.filter((r) => r.cc) ?? [];
  const blocked = accepting && (!preview || preview.problems.length > 0);

  const confirm = async (sendEmail = true) => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/volunteers/${row.id}/decision`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(sendEmail ? { decision } : { decision, sendEmail: false }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.error || "Could not save the decision.");
      const notice = !accepting
        ? `${row.applicantName} is marked not accepted. No email was sent.`
        : !sendEmail
          ? `${row.applicantName} is accepted. No email was sent.`
          : json.emailSent
          ? `${row.applicantName} is accepted. The email went to ${row.email}.`
          : String(json.reason || `${row.applicantName} is accepted, but the email did not go out.`);
      onDone(row.id, decision, notice);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Drawer
      open
      onClose={onClose}
      title={accepting ? `Accept ${row.applicantName}?` : `Mark ${row.applicantName} not accepted?`}
      subtitle={row.role}
      footer={
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="quiet" onClick={onClose} disabled={busy}>Cancel</Button>
          {accepting && preview && preview.problems.length > 0 && (
            <Button variant="secondary" onClick={() => confirm(false)} disabled={busy}>
              Accept without email
            </Button>
          )}
          <Button variant="primary" onClick={() => confirm()} disabled={busy || blocked}>
            {busy ? "Saving..." : accepting ? "Accept and send email" : "Mark not accepted"}
          </Button>
        </div>
      }
    >
      {!accepting && <p className="text-sm text-stone-700">This only records the decision. No email is sent.</p>}
      {accepting && !preview && !error && <p className="text-sm text-stone-500">Loading the email...</p>}
      {accepting && preview && (
        <div className="space-y-4 text-sm">
          <p className="text-stone-700">This email goes out as soon as you accept.</p>
          <dl className="space-y-2">
            <div>
              <dt className="text-[10px] font-bold uppercase tracking-wide text-stone-500">To</dt>
              <dd className="text-stone-900">{to.map((r) => r.email).join(", ") || "No one"}</dd>
            </div>
            {cc.length > 0 && (
              <div>
                <dt className="text-[10px] font-bold uppercase tracking-wide text-stone-500">Copy to</dt>
                <dd className="text-stone-900">{cc.map((r) => r.email).join(", ")}</dd>
              </div>
            )}
            <div>
              <dt className="text-[10px] font-bold uppercase tracking-wide text-stone-500">Subject</dt>
              <dd className="font-semibold text-stone-900">{preview.subject}</dd>
            </div>
          </dl>
          <pre className="whitespace-pre-wrap rounded-xl bg-stone-50 p-3 font-sans text-xs text-stone-800">{preview.body}</pre>
          {preview.problems.length > 0 && (
            <div className="rounded-xl border border-alert-red-border bg-alert-red-bg p-3 text-xs text-alert-red">
              <p className="font-bold">This email cannot be sent yet.</p>
              <ul className="mt-1 list-disc pl-4">
                {preview.problems.map((p) => <li key={p}>{p}</li>)}
              </ul>
              <a href="/admin/mail/templates" className="mt-2 inline-block font-bold underline">Fix the template</a>
              <p className="mt-2 text-stone-700">Or accept now without the email and send it later from Mail.</p>
            </div>
          )}
        </div>
      )}
      {error && <p className="mt-3 text-sm font-semibold text-alert-red">{error}</p>}
    </Drawer>
  );
}

const customColumns: Column<Flagged<CustomIntakeRow>>[] = [
  {
    key: "form",
    header: "Form",
    primary: true,
    cell: (row) => (
      <span>
        <b className="block text-stone-900">{row.formTitle}</b>
        <span className="text-xs text-stone-500">{humanizeStatus(row.audience || "custom response")}</span>
        <FlagNote flags={row.flags} />
      </span>
    ),
  },
  {
    key: "answers",
    header: "Answers",
    cell: (row) => (
      <details className="max-w-xl text-left">
        <summary className="cursor-pointer font-semibold text-forest-900 underline underline-offset-2">
          View {row.answers.length} answer{row.answers.length === 1 ? "" : "s"}
        </summary>
        <dl className="mt-3 space-y-2 rounded-xl bg-stone-50 p-3">
          {row.answers.map((answer, index) => (
            <div key={`${answer.label}-${index}`}>
              <dt className="text-[10px] font-bold uppercase tracking-wide text-stone-500">{answer.label}</dt>
              <dd className="whitespace-pre-wrap text-xs text-stone-800">{answer.value}</dd>
            </div>
          ))}
        </dl>
      </details>
    ),
  },
  { key: "date", header: "Submitted", cell: (row) => submittedDate(row.submittedAt) },
];

export default function IntakeClient({
  registrations,
  volunteers,
  custom,
  totals,
  initialFlaggedOnly = false,
}: {
  registrations: HeldCamper[];
  volunteers: Flagged<VolunteerIntakeRow>[];
  custom: Flagged<CustomIntakeRow>[];
  totals: Record<IntakeKind, number>;
  initialFlaggedOnly?: boolean;
}) {
  const router = useRouter();
  const [kind, setKind] = useState<IntakeKind>("registrations");
  const [query, setQuery] = useState("");
  const [flaggedOnly, setFlaggedOnly] = useState(initialFlaggedOnly);
  const needsLook = (row: HeldCamper) => Boolean(row.flags) || row.review === "needs_review";
  const flaggedCount = registrations.filter(needsLook).length + volunteers.filter((r) => r.flags).length + custom.filter((r) => r.flags).length;
  const [deciding, setDeciding] = useState<{ row: VolunteerIntakeRow; decision: Decision } | null>(null);
  const [decided, setDecided] = useState<Record<string, Decision>>({});
  const [notice, setNotice] = useState<string | null>(null);
  const [decidingCamper, setDecidingCamper] = useState<{ row: HeldCamper; decision: ReviewDecision } | null>(null);
  const [decidedCampers, setDecidedCampers] = useState<Record<string, ReviewDecision>>({});
  const [camperNotice, setCamperNotice] = useState<{ text: string; draft: string | null } | null>(null);
  const [viewing, setViewing] = useState<Viewing | null>(null);
  const columnsForRegistrations = useMemo(
    () => registrationColumns(
      (row, decision) => {
        setCamperNotice(null);
        setDecidingCamper({ row, decision });
      },
      (row) => setViewing({ kind: "registration", id: row.id, name: row.camperName }),
    ),
    [],
  );
  const columnsForVolunteers = useMemo(
    () => volunteerColumns(
      (row, decision) => {
        setNotice(null);
        setDeciding({ row, decision });
      },
      (row) => setViewing({ kind: "volunteer", id: row.id, name: row.applicantName }),
    ),
    [],
  );

  const filteredRegistrations = useMemo(
    () => registrations
      .map((row) => (decidedCampers[row.id] ? { ...row, review: decidedCampers[row.id] } : row))
      .filter((row) => (!flaggedOnly || needsLook(row)) && matchesIntakeSearch([
        row.camperName, row.guardianName, row.guardianEmail, row.guardianPhone,
        row.sessionName, row.status, row.paymentPlan, row.review === "needs_review" ? "needs review" : "",
      ], query)),
    [registrations, decidedCampers, query, flaggedOnly],
  );
  const filteredVolunteers = useMemo(
    () => volunteers.map((row) => (decided[row.id] ? { ...row, status: decided[row.id] } : row)).filter((row) => (!flaggedOnly || row.flags) && matchesIntakeSearch([
      row.applicantName, row.email, row.phone, row.role, row.status, row.backgroundStatus,
    ], query)),
    [volunteers, decided, query, flaggedOnly],
  );
  const filteredCustom = useMemo(
    () => custom.filter((row) => (!flaggedOnly || row.flags) && matchesIntakeSearch([
      row.formTitle, row.audience, searchableAnswerText(row.answers),
    ], query)),
    [custom, query, flaggedOnly],
  );

  const tabs: Array<{ kind: IntakeKind; label: string }> = [
    { kind: "registrations", label: "Campers" },
    { kind: "volunteers", label: "Volunteers" },
    { kind: "custom", label: "Custom forms" },
  ];

  const shown = kind === "registrations"
    ? filteredRegistrations.length
    : kind === "volunteers"
      ? filteredVolunteers.length
      : filteredCustom.length;

  return (
    <section className="space-y-4">
      <SectionHeader
        title="Incoming applications"
        description="Search the camp's current intake. Historical roster imports stay separate."
      />
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Intake type">
          {tabs.map((tab) => (
            <button
              key={tab.kind}
              type="button"
              role="tab"
              aria-selected={kind === tab.kind}
              onClick={() => setKind(tab.kind)}
              className={`rounded-full border px-3 py-2 text-xs font-bold transition ${
                kind === tab.kind
                  ? "border-forest-800 bg-forest-800 text-white"
                  : "border-stone-200 bg-white text-stone-700 hover:border-stone-400"
              }`}
            >
              {tab.label} ({totals[tab.kind]})
            </button>
          ))}
          {(flaggedCount > 0 || flaggedOnly) && (
            <button
              type="button"
              aria-pressed={flaggedOnly}
              onClick={() => setFlaggedOnly((on) => !on)}
              className={`rounded-full border px-3 py-2 text-xs font-bold transition ${
                flaggedOnly
                  ? "border-alert-red bg-alert-red text-white"
                  : "border-alert-red-border bg-alert-red-bg text-alert-red hover:border-alert-red"
              }`}
            >
              Flagged only ({flaggedCount})
            </button>
          )}
        </div>
        <label className="min-w-0 sm:w-80">
          <span className="sr-only">Search intake</span>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search name, email, session, role…"
            className={inputClass}
          />
        </label>
      </div>
      {(query || flaggedOnly) && <p className="text-xs text-stone-500">Showing {shown} matching record{shown === 1 ? "" : "s"}.</p>}

      {kind === "registrations" && camperNotice && (
        <p role="status" className="rounded-xl border border-forest-100 bg-forest-50 px-3 py-2 text-xs font-semibold text-forest-800">
          {camperNotice.text}
          {camperNotice.draft && (
            <> <a href={camperNotice.draft} className="underline underline-offset-2">Draft email to family</a></>
          )}
        </p>
      )}
      {kind === "registrations" && (
        <DataTable
          columns={columnsForRegistrations}
          rows={filteredRegistrations}
          rowKey={(row) => row.id}
          empty={query ? "No camper registrations match that search." : "No current camper registrations have been submitted."}
        />
      )}
      {kind === "volunteers" && notice && (
        <p role="status" className="rounded-xl border border-forest-100 bg-forest-50 px-3 py-2 text-xs font-semibold text-forest-800">{notice}</p>
      )}
      {kind === "volunteers" && (
        <DataTable
          columns={columnsForVolunteers}
          rows={filteredVolunteers}
          rowKey={(row) => row.id}
          empty={query ? "No volunteer applications match that search." : "No volunteer applications have been submitted."}
        />
      )}
      {kind === "custom" && (
        <DataTable
          columns={customColumns}
          rows={filteredCustom}
          rowKey={(row) => row.id}
          empty={query ? "No custom form responses match that search." : "No unlinked custom form responses are waiting."}
        />
      )}

      <SubmissionDrawer target={viewing} onClose={() => setViewing(null)} />

      <CamperDecisionDrawer
        target={decidingCamper}
        onClose={() => setDecidingCamper(null)}
        onDone={(row, decision, message) => {
          setDecidedCampers((current) => ({ ...current, [row.id]: decision }));
          setDecidingCamper(null);
          setCamperNotice({ text: message, draft: familyEmailDraftHref(row.guardianEmail, row.camperName) });
          router.refresh();
        }}
      />

      <DecisionDrawer
        target={deciding}
        onClose={() => setDeciding(null)}
        onDone={(id, status, message) => {
          setDecided((current) => ({ ...current, [id]: status }));
          setDeciding(null);
          setNotice(message);
          router.refresh();
        }}
      />

      {totals[kind] > 500 && (
        <p className="text-xs text-stone-500">Showing the 500 newest of {totals[kind]} records.</p>
      )}
    </section>
  );
}


/** Every answer on the form behind a Current Intake row, with flags and documents. */
function SubmissionDrawer({ target, onClose }: { target: Viewing | null; onClose: () => void }) {
  const [detail, setDetail] = useState<SubmissionDetail | null>(null);
  useEffect(() => {
    setDetail(null);
    if (!target) return;
    let live = true;
    loadSubmissionDetail(target.kind, target.id)
      .then((result) => live && setDetail(result))
      .catch(() => live && setDetail({ ok: false, message: "Could not load the answers. Reload and try again." }));
    return () => {
      live = false;
    };
  }, [target]);
  if (!target) return null;

  return (
    <Drawer
      open
      onClose={onClose}
      title={target.name}
      subtitle={detail?.ok ? `${detail.formTitle}${detail.submittedAt ? `, ${submittedDate(detail.submittedAt)}` : ""}` : undefined}
    >
      {!detail && <p className="text-sm text-stone-500">Loading the answers...</p>}
      {detail && !detail.ok && <p className="text-sm font-semibold text-alert-red">{detail.message}</p>}
      {detail?.ok && (
        <div className="space-y-5 text-sm">
          {detail.flags.length > 0 && (
            <section className="rounded-xl border border-alert-red-border bg-alert-red-bg p-3">
              <h3 className="text-xs font-bold uppercase tracking-wide text-alert-red">Flagged answers</h3>
              <ul className="mt-1 space-y-1 text-stone-800">
                {detail.flags.map((f, i) => (
                  <li key={i}>
                    <b>{f.label}</b>{f.camperName ? ` (${f.camperName})` : ""}: {f.answer}
                  </li>
                ))}
              </ul>
            </section>
          )}
          {detail.documents.length > 0 && (
            <section>
              <h3 className="text-xs font-bold uppercase tracking-wide text-stone-500">Documents</h3>
              <ul className="mt-1 space-y-1">
                {detail.documents.map((d, i) => (
                  <li key={i} className="flex items-center justify-between gap-2">
                    <span className="text-stone-800">{d.name}</span>
                    <Badge tone={toneFor(d.status)}>{humanizeStatus(d.status)}</Badge>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <section>
            <h3 className="text-xs font-bold uppercase tracking-wide text-stone-500">Answers</h3>
            <dl className="mt-1 divide-y divide-stone-100">
              {detail.answers.map((a, i) => (
                <div key={i} className="py-2">
                  <dt className="text-xs font-semibold text-stone-500">{a.label}</dt>
                  <dd className="whitespace-pre-wrap text-stone-900 [overflow-wrap:anywhere]">{a.value}</dd>
                </div>
              ))}
            </dl>
          </section>
        </div>
      )}
    </Drawer>
  );
}
