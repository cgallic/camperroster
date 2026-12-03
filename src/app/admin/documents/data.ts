/* eslint-disable @typescript-eslint/no-explicit-any */

import { createClient } from "@/lib/supabase/server";
import { defaultExpiryCutoff, type DocumentStatus } from "@/lib/documents";
import { clearanceCutoff } from "@/lib/meeting-checkin";
import { carriedOverLabel, coveringRecords, isRequiredFor, recordsByApplication } from "@/lib/document-carry-over";
import { hasCamperConditions, loadCamperAnswers } from "@/lib/document-carry-over-server";

export type PersonKind = "camper" | "teen_volunteer" | "adult_volunteer";

export type OutstandingRow = {
  personId: string;
  personName: string;
  kind: PersonKind;
  missing: string[];
  rejected: string[];
  expired: string[];
  /** Every owed upload for this person, so staff can attach a scan on their behalf. */
  uploads: UploadSlot[];
};

export type UploadSlot = {
  typeId: string;
  typeName: string;
  recordId: string | null;
  state: "missing" | "rejected" | "expired";
  isInsurance: boolean;
};

export type ReviewRow = {
  recordId: string;
  personName: string;
  kind: PersonKind;
  typeName: string;
  submittedAt: string | null;
  hasFile: boolean;
  /** "Carried over from 2026" when a family kept last year's file. */
  carriedOver: string | null;
};

/** A document that counts this season because it was filed in an earlier one. */
export type CarriedRow = {
  key: string;
  personName: string;
  kind: PersonKind;
  typeName: string;
  label: string;
};

export type ExpiringRow = {
  recordId: string;
  personName: string;
  typeName: string;
  expiresOn: string;
  validityMonths: number | null;
  alreadyLapsed: boolean;
};

export type GroupSummary = {
  kind: PersonKind;
  label: string;
  people: number;
  requiredTotal: number;
  approved: number;
  outstanding: number;
};

export type DocumentsDashboard = {
  cutoff: string;
  seasonName: string | null;
  summaries: GroupSummary[];
  outstanding: OutstandingRow[];
  reviewQueue: ReviewRow[];
  expiring: ExpiringRow[];
  carried: CarriedRow[];
};

const KIND_LABEL: Record<PersonKind, string> = {
  camper: "Campers",
  teen_volunteer: "Teen volunteers",
  adult_volunteer: "Adult volunteers",
};

function personName(camper: any, staff: any): string {
  if (camper) return [camper.legal_first_name, camper.legal_last_name].filter(Boolean).join(" ") || "Unnamed camper";
  if (staff) return [staff.first_name, staff.last_name].filter(Boolean).join(" ") || "Unnamed volunteer";
  return "Unknown";
}

/**
 * A staff application is a teen or an adult volunteer. The camp's cut is age:
 * under 18 at the start of camp is a teen. `birth_date` is what the volunteer
 * form collects, so that is what we read; without one we assume adult, because
 * the adult list (PGC, VIRTUS, background check) is the stricter one to miss.
 */
function staffKind(staff: any): PersonKind {
  const birth = staff?.birth_date;
  if (!birth) return "adult_volunteer";
  const age = (Date.now() - new Date(birth).getTime()) / (365.25 * 24 * 3600 * 1000);
  return age < 18 ? "teen_volunteer" : "adult_volunteer";
}

/** Everything the documents dashboard renders, in one pass. */
export async function loadDocumentsDashboard(campId: string): Promise<DocumentsDashboard> {
  const supabase = await createClient();

  const [{ data: season }, { data: types }, { data: records }, { data: seasons }, { data: apps }] = await Promise.all([
    supabase.from("seasons").select("name, year, forms_due_on, is_active").eq("camp_id", campId).eq("is_active", true).maybeSingle(),
    supabase.from("document_types").select("*").eq("camp_id", campId).order("display_order"),
    // "*" rather than a column list: carried_over_from may not be migrated yet.
    supabase
      .from("document_records")
      .select("*, campers(legal_first_name, legal_last_name), staff_applications(first_name, last_name, birth_date)")
      .eq("camp_id", campId),
    supabase.from("seasons").select("id, year").eq("camp_id", campId),
    // Every application in this camp, past years too, so a returning volunteer's
    // clearances on file follow them to this year's application by email.
    supabase.from("staff_applications").select("id, email, status").eq("camp_id", campId),
  ]);

  // Credentials that lapse before this date need renewing before camp.
  const cutoff = (season as any)?.forms_due_on ?? defaultExpiryCutoff();
  const today = new Date().toISOString().slice(0, 10);
  // A clearance borrowed from an older application must still be good on Aug 1.
  const renewBy = (season as any)?.year ? clearanceCutoff(Number((season as any).year)) : null;

  const allTypes = (types ?? []) as any[];
  const typeById = new Map<string, any>();
  for (const t of allTypes) typeById.set(t.id, t);

  const rows = (records ?? []) as any[];
  const recordById = new Map<string, any>(rows.map((r) => [r.id, r]));
  const yearBySeason = new Map<string, number>(((seasons ?? []) as any[]).map((s) => [s.id, Number(s.year)]));
  const appRows = (apps ?? []) as any[];
  const pastVolunteer = new Set(appRows.filter((a) => a.status === "past_volunteer").map((a) => a.id as string));
  const staffPool = recordsByApplication(
    appRows.map((a) => ({ id: a.id as string, email: (a.email as string | null) ?? null })),
    rows.filter((r) => r.staff_application_id),
  );

  const camperIds = [...new Set(rows.map((r) => r.camper_id).filter(Boolean))] as string[];
  const answersByCamper = hasCamperConditions(allTypes) ? await loadCamperAnswers(supabase, campId, camperIds) : null;

  // --- Per-person roll-up ------------------------------------------------
  // One entry per person with paperwork on file this camp. A volunteer kept
  // on file from a past season is not tracked; their records follow them to
  // this year's application instead.
  const people = new Map<string, OutstandingRow & { approved: number; required: number }>();
  const ownRecords = new Map<string, any[]>();
  for (const r of rows) {
    const id = r.camper_id ?? r.staff_application_id;
    if (!id || !typeById.has(r.document_type_id)) continue;
    if (!r.camper_id && pastVolunteer.has(id)) continue;
    ownRecords.set(id, [...(ownRecords.get(id) ?? []), r]);
    if (!people.has(id)) {
      people.set(id, {
        personId: id,
        personName: personName(r.campers, r.staff_applications),
        kind: r.camper_id ? "camper" : staffKind(r.staff_applications),
        missing: [],
        rejected: [],
        expired: [],
        uploads: [],
        approved: 0,
        required: 0,
      });
    }
  }

  const carried: CarriedRow[] = [];
  const yearOf = (record: any) => (record?.season_id ? yearBySeason.get(record.season_id) ?? null : null);

  for (const entry of people.values()) {
    const own = ownRecords.get(entry.personId) ?? [];
    const isCamper = entry.kind === "camper";
    const pool = isCamper ? own : staffPool.get(entry.personId) ?? own;
    const covering = isCamper
      ? new Map(own.filter((r) => r.status === "approved").map((r) => [r.document_type_id as string, r]))
      : coveringRecords(entry.personId, pool, renewBy);
    const owed = allTypes.filter(
      (t) =>
        t.applies_to === entry.kind &&
        (isCamper ? isRequiredFor(t, answersByCamper?.get(entry.personId) ?? null) : t.is_required),
    );

    for (const t of owed) {
      entry.required += 1;
      const covered = covering.get(t.id);
      if (covered) {
        entry.approved += 1;
        const borrowed = !isCamper && covered.staff_application_id !== entry.personId;
        const kept = isCamper && covered.carried_over_from;
        if (borrowed || kept) {
          carried.push({
            key: `${entry.personId}:${t.id}`,
            personName: entry.personName,
            kind: entry.kind,
            typeName: t.name,
            label: carriedOverLabel(yearOf(kept ? recordById.get(covered.carried_over_from) : covered)),
          });
        }
        continue;
      }
      const latest = own
        .filter((r) => r.document_type_id === t.id)
        .sort((a, b) => String(b.updated_at ?? "").localeCompare(String(a.updated_at ?? "")))[0];
      // A clearance on an older application that lapses before camp reads as expired.
      const lapsedElsewhere = !latest && pool.some((r) => r.document_type_id === t.id && (r.status === "approved" || r.status === "expired"));
      const status = (latest?.status ?? (lapsedElsewhere ? "expired" : "missing")) as DocumentStatus;
      if (status === "rejected") entry.rejected.push(t.name);
      else if (status === "expired") entry.expired.push(t.name);
      else if (status === "missing") entry.missing.push(t.name);
      if (t.requires_upload && (status === "rejected" || status === "expired" || status === "missing")) {
        entry.uploads.push({
          typeId: t.id,
          typeName: t.name,
          recordId: latest?.id ?? null,
          state: status,
          isInsurance: /insurance/i.test(t.code ?? ""),
        });
      }
    }
  }
  carried.sort((a, b) => a.personName.localeCompare(b.personName) || a.typeName.localeCompare(b.typeName));

  // --- Summaries ---------------------------------------------------------
  const summaries: GroupSummary[] = (["camper", "teen_volunteer", "adult_volunteer"] as PersonKind[]).map((kind) => {
    const group = [...people.values()].filter((p) => p.kind === kind);
    const requiredTotal = group.reduce((n, p) => n + p.required, 0);
    const approved = group.reduce((n, p) => n + p.approved, 0);
    return {
      kind,
      label: KIND_LABEL[kind],
      people: group.length,
      requiredTotal,
      approved,
      outstanding: requiredTotal - approved,
    };
  });

  const outstanding = [...people.values()]
    .filter((p) => p.missing.length || p.rejected.length || p.expired.length)
    .map(({ personId, personName: name, kind, missing, rejected, expired, uploads }) => ({
      personId,
      personName: name,
      kind,
      missing,
      rejected,
      expired,
      uploads,
    }))
    .sort(
      (a, b) =>
        b.expired.length + b.rejected.length - (a.expired.length + a.rejected.length) ||
        b.missing.length - a.missing.length ||
        a.personName.localeCompare(b.personName),
    );

  // --- Review queue ------------------------------------------------------
  const reviewQueue: ReviewRow[] = rows
    .filter((r) => r.status === "submitted")
    .map((r) => ({
      recordId: r.id,
      personName: personName(r.campers, r.staff_applications),
      kind: (r.camper_id ? "camper" : staffKind(r.staff_applications)) as PersonKind,
      typeName: typeById.get(r.document_type_id)?.name ?? "Document",
      submittedAt: r.updated_at ?? null,
      hasFile: !!r.file_path,
      carriedOver: r.carried_over_from ? carriedOverLabel(yearOf(recordById.get(r.carried_over_from))) : null,
    }))
    .sort((a, b) => (a.submittedAt ?? "").localeCompare(b.submittedAt ?? ""));

  // --- Expiring soon -----------------------------------------------------
  // The whole reason validity_months exists: a returning volunteer's PGC or
  // background check lapsing before camp, surfaced now rather than at check-in.
  const expiring: ExpiringRow[] = rows
    .filter((r) => r.expires_on && r.expires_on <= cutoff && typeById.get(r.document_type_id)?.validity_months)
    .map((r) => ({
      recordId: r.id,
      personName: personName(r.campers, r.staff_applications),
      typeName: typeById.get(r.document_type_id)?.name ?? "Credential",
      expiresOn: r.expires_on as string,
      validityMonths: typeById.get(r.document_type_id)?.validity_months ?? null,
      alreadyLapsed: (r.expires_on as string) < today,
    }))
    .sort((a, b) => a.expiresOn.localeCompare(b.expiresOn));

  return {
    cutoff,
    seasonName: (season as any)?.name ?? null,
    summaries,
    outstanding,
    reviewQueue,
    expiring,
    carried,
  };
}
