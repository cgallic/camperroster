"use client";

/* eslint-disable @typescript-eslint/no-explicit-any */

import { useState } from "react";
import Link from "next/link";
import { Check, RefreshCw, ShieldAlert } from "lucide-react";
import { CURRENT_VOLUNTEER_FILTER } from "@/lib/intake";
import { createClient } from "@/lib/supabase/client";
import {
  Badge,
  Button,
  buttonClass,
  DataTable,
  Drawer,
  PageHeader,
  Panel,
  PageShell,
  StatCard,
  StatStrip,
  StatusDot,
  type Column,
} from "@/components/ui";
import {
  buildTriageItems,
  campersDisplayCount,
  volsDisplayCount,
  HEALTH_SELECT,
  REFERENCE_SELECT,
  type TriageItem,
} from "./triage";


export default function AdminDashboardClient({
  campId,
  camperCapacity,
  initialCampersCount,
  initialVolsCount,
  initialTriageItems,
  statusPanels,
}: {
  /** The active camp. RLS alone would also return the user's other camps' rows. */
  campId: string;
  /** Total cabin beds; null when no cabins are set up yet. */
  camperCapacity: number | null;
  initialCampersCount: number;
  initialVolsCount: number;
  initialTriageItems: TriageItem[];
  /** Server-rendered registration status, needs-action list and setup checklist. */
  statusPanels?: React.ReactNode;
}) {
  const [loading, setLoading] = useState(false);
  const [campersCount, setCampersCount] = useState(initialCampersCount);
  const [volsCount, setVolsCount] = useState(initialVolsCount);
  const [triageItems, setTriageItems] = useState<TriageItem[]>(initialTriageItems);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedRecord, setSelectedRecord] = useState<TriageItem | null>(null);
  const [saving, setSaving] = useState(false);
  const [drawerError, setDrawerError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const fetchLiveData = async () => {
    setLoading(true);
    try {
      const supabase = createClient();

      const { count: regCount } = await supabase.from("registrations").select("*", { count: "exact", head: true }).eq("camp_id", campId);
      if (regCount !== null) setCampersCount(campersDisplayCount(regCount));

      const { count: volCount } = await supabase.from("staff_applications").select("*", { count: "exact", head: true }).eq("camp_id", campId).or(CURRENT_VOLUNTEER_FILTER);
      if (volCount !== null) setVolsCount(volsDisplayCount(volCount));

      const { data: healthData } = await supabase.from("health_profiles").select(HEALTH_SELECT).eq("camp_id", campId).eq("has_allergies", true).is("immunization_reviewed_at", null);

      const { data: refData } = await supabase.from("staff_references").select(REFERENCE_SELECT).eq("camp_id", campId).not("director_reviewed", "is", true).limit(25);

      setTriageItems(buildTriageItems(healthData as any[] | null, refData as any[] | null));
    } catch (e) {
      console.error("Fetch Error:", e);
    } finally {
      setLoading(false);
    }
  };

  const openRecord = (rec: TriageItem) => {
    setSelectedRecord(rec);
    setDrawerError(null);
    setDrawerOpen(true);
  };

  const handleApprove = async () => {
    if (!selectedRecord) return;
    // Goes through /api/admin/approve, which records who approved and when and
    // leaves the camper's special-care notes alone.
    setSaving(true);
    setDrawerError(null);
    try {
      const res = await fetch("/api/admin/approve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: selectedRecord.type, id: selectedRecord.data.id }),
      });
      const result = await res.json().catch(() => null);
      if (!res.ok || !result?.success) {
        setDrawerError(
          res.status === 403
            ? selectedRecord.type === "medical"
              ? "Only the nurse or a director can sign off a medical review."
              : "Only a registrar, red shirt or director can approve a reference."
            : result?.error || "Could not save this. Nothing was changed.",
        );
        return;
      }
      setNotice(
        selectedRecord.type === "medical"
          ? `${selectedRecord.title}'s health form is signed off.`
          : `Reference for ${selectedRecord.title} approved.`,
      );
      setTriageItems((items) => items.filter((i) => i !== selectedRecord));
      setDrawerOpen(false);
      fetchLiveData();
    } finally {
      setSaving(false);
    }
  };

  // Split the queue by what it is actually waiting on, so the strip answers
  // "what is late" and "what is merely waiting" rather than one lump total.
  const medicalHolds = triageItems.filter((i) => i.type === "medical").length;
  const referenceHolds = triageItems.length - medicalHolds;

  const columns: Column<TriageItem>[] = [
    {
      key: "who",
      header: "Record",
      primary: true,
      cell: (item) => (
        <div className="min-w-0">
          <div className="truncate font-semibold text-stone-900">{item.title}</div>
          <div className="mt-0.5 text-[11px] text-stone-500">{item.sub}</div>
        </div>
      ),
    },
    {
      key: "status",
      header: "Waiting on",
      cell: (item) => (
        <StatusDot
          tone={item.type === "medical" ? "overdue" : "pending"}
          label={item.type === "medical" ? "Medical review" : "Reference review"}
        />
      ),
    },
    {
      key: "detail",
      header: "Detail",
      cell: (item) => <span className="text-xs text-stone-600">{item.detail}</span>,
    },
    {
      key: "action",
      header: "Review",
      action: true,
      cell: (item) => (
        <Button
          variant="secondary"
          size="sm"
          onClick={(e) => {
            e.stopPropagation();
            openRecord(item);
          }}
        >
          Review record
        </Button>
      ),
    },
  ];

  return (
    <PageShell>
      <PageHeader
        eyebrow="Live camp data"
        title="Director Command Center"
        description="Where the season stands this morning, and the records nobody else can clear."
        actions={
          <>
            <Link href="/admin/history" className={buttonClass("secondary")}>Camp records</Link>
            <Button variant="secondary" onClick={fetchLiveData}>
              <RefreshCw className={"h-3.5 w-3.5 " + (loading ? "animate-spin" : "")} />
              Refresh
            </Button>
            <Button
              variant="destructive"
              disabled
              title="Emergency messaging is not configured for this camp."
            >
              <ShieldAlert className="h-4 w-4" />
              Emergency messaging unavailable
            </Button>
          </>
        }
      />

      <StatStrip>
        <StatCard
          label="Campers registered"
          value={campersCount}
          of={camperCapacity ?? undefined}
          tone="complete"
          progress={camperCapacity ? (campersCount / camperCapacity) * 100 : undefined}
          progressLabel={
            camperCapacity
              ? `of ${camperCapacity} cabin beds, ${Math.max(0, camperCapacity - campersCount)} left`
              : undefined
          }
          hint={camperCapacity ? undefined : "Add cabins to see how many beds are left."}
        />
        <StatCard
          label="Volunteers in pipeline"
          value={volsCount}
          tone="pending"
          hint="Volunteer applications for this season."
        />
        <StatCard
          label="Medical holds"
          value={medicalHolds}
          tone="overdue"
          hint="Allergy and EpiPen records a nurse has not signed off."
        />
        <StatCard
          label="References to hear"
          value={referenceHolds}
          tone="pending"
          hint="Completed reference calls waiting on a director."
        />
      </StatStrip>

      {statusPanels}

      <div className="space-y-3">
        {notice && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-forest-100 bg-forest-50 px-4 py-3 text-sm font-semibold text-forest-800">
            <span>✓ {notice}</span>
            <button type="button" className="text-xs text-forest-700 underline" onClick={() => setNotice(null)}>Dismiss</button>
          </div>
        )}
        <Panel
          title="Priority triage queue"
          description="Live records requiring director or medical clearance."
          actions={<Badge tone="complete">Up to date</Badge>}
          bodyClassName="p-0"
        >
          <DataTable
            columns={columns}
            rows={triageItems}
            rowKey={(_, i) => String(i)}
            loading={loading && triageItems.length === 0}
            onRowClick={openRecord}
            empty="Nothing is waiting on you. The queue is clear."
            className="rounded-none border-0"
          />
        </Panel>
      </div>

      <Drawer
        open={drawerOpen && Boolean(selectedRecord)}
        onClose={() => setDrawerOpen(false)}
        title={selectedRecord?.type === "medical" ? "Allergy review" : "Volunteer reference"}
        subtitle={selectedRecord ? `${selectedRecord.title} · ${selectedRecord.sub}` : undefined}
        footer={
          <div className="space-y-2">
            {drawerError && <p className="text-xs font-semibold text-alert-red">{drawerError}</p>}
            <Button variant="primary" className="w-full py-3" onClick={handleApprove} disabled={saving}>
              <Check className="h-4 w-4" />
              {saving
                ? "Saving…"
                : selectedRecord?.type === "medical"
                  ? "Mark reviewed by the nurse"
                  : "Approve this reference"}
            </Button>
            <p className="text-center text-[11px] text-stone-500">
              {selectedRecord?.type === "medical"
                ? "Records who reviewed it and when. The camper's notes are not changed."
                : "Records that a director heard this reference. It leaves the queue."}
            </p>
          </div>
        }
      >
        {selectedRecord && selectedRecord.type === "medical" ? (
          <MedicalDetail data={selectedRecord.data} />
        ) : selectedRecord ? (
          <ReferenceDetail data={selectedRecord.data} applicant={selectedRecord.title} />
        ) : null}
      </Drawer>
    </PageShell>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-1.5">
      <h3 className="text-[11px] font-bold uppercase tracking-wide text-stone-500">{title}</h3>
      <div className="text-sm leading-relaxed text-stone-800">{children}</div>
    </section>
  );
}

function orNone(value: unknown, none = "None listed") {
  const text = typeof value === "string" ? value.trim() : "";
  return text ? text : <span className="text-stone-400">{none}</span>;
}

function ageFrom(birth: string | null | undefined): string | null {
  if (!birth) return null;
  const years = Math.floor((Date.now() - new Date(birth).getTime()) / (365.25 * 24 * 3600 * 1000));
  return Number.isFinite(years) && years > 0 ? `${years} years old` : null;
}

function MedicalDetail({ data }: { data: any }) {
  const age = ageFrom(data.campers?.birth_date);
  return (
    <div className="space-y-5">
      <div className="space-y-1 rounded-xl border border-alert-red-border bg-alert-red-bg p-4">
        <p className="text-[11px] font-bold uppercase tracking-wide text-alert-red">Allergy</p>
        <b className="block text-base text-alert-red">{data.allergy_details || "Allergy details not provided"}</b>
        <p className="text-sm text-stone-700">
          {data.has_epipen
            ? `EpiPen: yes${data.epipen_location ? `, kept in ${data.epipen_location}` : ""}`
            : "EpiPen: none recorded"}
        </p>
      </div>
      {age && <Section title="Age">{age}</Section>}
      <Section title="Medications">
        {data.has_medications ? orNone(data.medication_details, "Takes medication, details not given") : "None"}
      </Section>
      <Section title="Medical conditions">{orNone(data.medical_conditions)}</Section>
      <Section title="Dietary needs">{orNone(data.dietary_restrictions)}</Section>
      <Section title="Notes from the family">{orNone(data.special_care_notes, "No notes")}</Section>
      <Section title="Doctor">
        {data.physician_name || data.physician_phone ? (
          <span>
            {data.physician_name || "Name not given"}
            {data.physician_phone && (
              <>
                {" · "}
                <a className="font-semibold text-forest-700 underline" href={`tel:${data.physician_phone}`}>{data.physician_phone}</a>
              </>
            )}
          </span>
        ) : (
          orNone("", "Not given")
        )}
      </Section>
    </div>
  );
}

function ReferenceDetail({ data, applicant }: { data: any; applicant: string }) {
  const app = data.staff_applications ?? {};
  return (
    <div className="space-y-5">
      <Section title="Applicant">
        {applicant}
        {app.role_applied ? <span className="text-stone-500"> · {app.role_applied}</span> : null}
      </Section>
      <Section title="Reference">
        {data.reference_name || "Unnamed reference"}
        {data.relationship ? <span className="text-stone-500"> · {data.relationship}</span> : null}
        {data.phone && (
          <>
            {" · "}
            <a className="font-semibold text-forest-700 underline" href={`tel:${data.phone}`}>{data.phone}</a>
          </>
        )}
      </Section>
      <Section title="Call score">{data.sentiment_score == null ? "Not scored yet" : `${data.sentiment_score} out of 5`}</Section>
      <Section title="What they said">
        {data.call_transcript ? (
          <p className="whitespace-pre-wrap rounded-xl border border-stone-200 bg-stone-50 p-4 text-sm leading-relaxed text-stone-700">
            {data.call_transcript}
          </p>
        ) : (
          orNone("", "No call transcript yet")
        )}
      </Section>
    </div>
  );
}
