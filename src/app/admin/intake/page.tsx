import Link from "next/link";
import StaffHeader from "@/components/StaffHeader";
import { PageHeader, PageShell, StatCard, StatStrip } from "@/components/ui";
import { requireArea } from "@/lib/auth";
import { answerLabel } from "@/lib/form-family-intake";
import { CURRENT_VOLUNTEER_FILTER, humanizeIntakeValue, type CustomIntakeRow, type RegistrationIntakeRow, type VolunteerIntakeRow } from "@/lib/intake";
import { createClient } from "@/lib/supabase/server";
import RegistrationStatusPanel from "@/components/RegistrationStatusPanel";
import { loadFormStatus, type FormStatus } from "../home-status";
import { readStoredFlags } from "@/lib/form-flags";
import { readReviewStatus, type ReviewStatus } from "@/lib/camper-review";
import IntakeClient, { type Flagged, type HeldCamper, type IntakeFlags } from "./IntakeClient";

export const dynamic = "force-dynamic";

type DbRow = Record<string, any>;

function unique(values: Array<string | null | undefined>): string[] {
  return [...new Set(values.filter((value): value is string => Boolean(value)))];
}

function byId(rows: DbRow[] | null): Map<string, DbRow> {
  return new Map((rows ?? []).map((row) => [String(row.id), row]));
}

async function rowsByIds(
  supabase: Awaited<ReturnType<typeof createClient>>,
  table: "campers" | "guardians" | "camp_sessions" | "form_definitions" | "registration_periods" | "form_fields",
  columns: string,
  campId: string,
  ids: string[],
) {
  if (ids.length === 0) return [] as DbRow[];
  const { data, error } = await supabase
    .from(table)
    .select(columns)
    .eq("camp_id", campId)
    .in("id", ids);
  if (error) throw error;
  return (data ?? []) as DbRow[];
}

/**
 * Submissions with flagged answers nobody has reviewed yet. Before the flags
 * columns are migrated this is simply empty.
 */
async function loadUnreviewedFlags(supabase: Awaited<ReturnType<typeof createClient>>, campId: string) {
  const { data, error } = await supabase
    .from("form_submissions")
    .select("id, registration_id, staff_application_id, flags")
    .eq("camp_id", campId)
    .is("flags_reviewed_at", null)
    .neq("flags", "[]")
    .limit(500);
  const byRegistration = new Map<string, IntakeFlags>();
  const byVolunteer = new Map<string, IntakeFlags>();
  const bySubmission = new Map<string, IntakeFlags>();
  if (error) return { byRegistration, byVolunteer, bySubmission };

  for (const row of (data ?? []) as DbRow[]) {
    const flags = readStoredFlags(row.flags);
    if (flags.length === 0) continue;
    const submissionId = String(row.id);
    bySubmission.set(submissionId, { submissionId, flags });
    if (row.staff_application_id) byVolunteer.set(String(row.staff_application_id), { submissionId, flags });
    // A family submission covers every camper in it; each flag says whose
    // registration it belongs to, and household questions go on the first.
    for (const flag of flags) {
      const registrationId = flag.registration_id ?? row.registration_id;
      if (!registrationId) continue;
      const entry = byRegistration.get(String(registrationId)) ?? { submissionId, flags: [] };
      entry.flags.push(flag);
      byRegistration.set(String(registrationId), entry);
    }
  }
  return { byRegistration, byVolunteer, bySubmission };
}

/**
 * Campers held for leadership review, and the decision on each. Read on its
 * own so the page still loads before the review column is migrated.
 */
async function loadReviewStatuses(supabase: Awaited<ReturnType<typeof createClient>>, campId: string) {
  const byRegistration = new Map<string, ReviewStatus>();
  const { data, error } = await supabase
    .from("registrations")
    .select("id, review_status")
    .eq("camp_id", campId)
    .not("review_status", "is", null)
    .limit(1000);
  if (error) return byRegistration;
  for (const row of (data ?? []) as DbRow[]) {
    const status = readReviewStatus(row.review_status);
    if (status) byRegistration.set(String(row.id), status);
  }
  return byRegistration;
}

export default async function AdminIntakePage({ searchParams }: { searchParams: Promise<{ flagged?: string }> }) {
  const membership = await requireArea("admin", "/admin/intake");
  const supabase = await createClient();
  const { flagged } = await searchParams;

  const [forms, registrationResult, volunteerResult, customResult, reviewFlags, reviewStatuses] = await Promise.all([
    loadFormStatus(supabase, membership.campId),
    supabase
      .from("registrations")
      .select("id, camper_id, guardian_id, session_id, status, payment_plan, created_at", { count: "exact" })
      .eq("camp_id", membership.campId)
      .order("created_at", { ascending: false })
      .limit(500),
    supabase
      .from("staff_applications")
      .select("id, first_name, last_name, email, phone, role_applied, status, background_status, created_at", { count: "exact" })
      .eq("camp_id", membership.campId)
      .or(CURRENT_VOLUNTEER_FILTER)
      .order("created_at", { ascending: false })
      .limit(500),
    supabase
      .from("form_submissions")
      .select("id, form_id, answers, submitted_at, created_at", { count: "exact" })
      .eq("camp_id", membership.campId)
      .is("registration_id", null)
      .is("staff_application_id", null)
      .order("submitted_at", { ascending: false, nullsFirst: false })
      .limit(500),
    loadUnreviewedFlags(supabase, membership.campId),
    loadReviewStatuses(supabase, membership.campId),
  ]);

  for (const result of [registrationResult, volunteerResult, customResult]) {
    if (result.error) throw result.error;
  }

  const registrations = (registrationResult.data ?? []) as DbRow[];
  const volunteers = (volunteerResult.data ?? []) as DbRow[];
  const customSubmissions = (customResult.data ?? []) as DbRow[];

  const [campers, guardians, sessions, definitions] = await Promise.all([
    rowsByIds(supabase, "campers", "id, legal_first_name, legal_last_name, preferred_name", membership.campId, unique(registrations.map((row) => row.camper_id))),
    rowsByIds(supabase, "guardians", "id, first_name, last_name, email, phone", membership.campId, unique(registrations.map((row) => row.guardian_id))),
    rowsByIds(supabase, "camp_sessions", "id, name", membership.campId, unique(registrations.map((row) => row.session_id))),
    rowsByIds(supabase, "form_definitions", "id, title, period_id", membership.campId, unique(customSubmissions.map((row) => row.form_id))),
  ]);

  const definitionIds = definitions.map((row) => String(row.id));
  const periodIds = unique(definitions.map((row) => row.period_id));
  const [periods, fields] = await Promise.all([
    rowsByIds(supabase, "registration_periods", "id, audience, name", membership.campId, periodIds),
    definitionIds.length
      ? supabase
          .from("form_fields")
          .select("id, form_id, field_key, label, display_order")
          .eq("camp_id", membership.campId)
          .in("form_id", definitionIds)
          .order("display_order")
          .then(({ data, error }) => {
            if (error) throw error;
            return (data ?? []) as DbRow[];
          })
      : Promise.resolve([] as DbRow[]),
  ]);

  const camperMap = byId(campers);
  const guardianMap = byId(guardians);
  const sessionMap = byId(sessions);
  const definitionMap = byId(definitions);
  const periodMap = byId(periods);

  const registrationRows: HeldCamper[] = registrations.map((row) => {
    const camper = camperMap.get(String(row.camper_id));
    const guardian = guardianMap.get(String(row.guardian_id));
    const session = sessionMap.get(String(row.session_id));
    return {
      id: String(row.id),
      camperName: camper
        ? `${camper.preferred_name || camper.legal_first_name} ${camper.legal_last_name}`.trim()
        : "Camper record unavailable",
      guardianName: guardian ? `${guardian.first_name} ${guardian.last_name}`.trim() : "Guardian record unavailable",
      guardianEmail: String(guardian?.email ?? ""),
      guardianPhone: String(guardian?.phone ?? ""),
      sessionName: String(session?.name ?? ""),
      status: String(row.status ?? "submitted"),
      paymentPlan: String(row.payment_plan ?? ""),
      submittedAt: String(row.created_at ?? ""),
      flags: reviewFlags.byRegistration.get(String(row.id)),
      review: reviewStatuses.get(String(row.id)) ?? null,
    };
  });

  const volunteerRows: Flagged<VolunteerIntakeRow>[] = volunteers.map((row) => ({
    id: String(row.id),
    applicantName: `${row.first_name ?? ""} ${row.last_name ?? ""}`.trim() || "Applicant name unavailable",
    email: String(row.email ?? ""),
    phone: String(row.phone ?? ""),
    role: String(row.role_applied ?? "Not specified"),
    status: String(row.status ?? "submitted"),
    backgroundStatus: String(row.background_status ?? ""),
    submittedAt: String(row.created_at ?? ""),
    flags: reviewFlags.byVolunteer.get(String(row.id)),
  }));

  const labelsByForm = new Map<string, Map<string, string>>();
  for (const field of fields) {
    const formId = String(field.form_id);
    const labels = labelsByForm.get(formId) ?? new Map<string, string>();
    labels.set(String(field.field_key), String(field.label));
    labelsByForm.set(formId, labels);
  }

  const customRows: Flagged<CustomIntakeRow>[] = customSubmissions.map((row) => {
    const formId = String(row.form_id);
    const definition = definitionMap.get(formId);
    const period = definition ? periodMap.get(String(definition.period_id)) : undefined;
    const labels = labelsByForm.get(formId) ?? new Map<string, string>();
    const answers = row.answers && typeof row.answers === "object" && !Array.isArray(row.answers)
      ? Object.entries(row.answers as Record<string, unknown>).map(([key, value]) => ({
          label: answerLabel(labels, key),
          value: humanizeIntakeValue(value),
        }))
      : [];
    return {
      id: String(row.id),
      formTitle: String(definition?.title ?? period?.name ?? "Custom registration form"),
      audience: String(period?.audience ?? "custom response"),
      submittedAt: String(row.submitted_at ?? row.created_at ?? ""),
      answers,
      flags: reviewFlags.bySubmission.get(String(row.id)),
    };
  });

  const totals = {
    registrations: registrationResult.count ?? registrationRows.length,
    volunteers: volunteerResult.count ?? volunteerRows.length,
    custom: customResult.count ?? customRows.length,
  };

  return (
    <>
      <StaffHeader />
      <PageShell>
        <PageHeader
          eyebrow="Director & registrar"
          title="Current Intake"
          description="Every current camper registration, volunteer application, and standalone custom-form response for this camp."
          actions={
            <Link href="/admin/forms" className="rounded-lg border border-stone-200 bg-white px-3.5 py-2 text-xs font-bold text-stone-700 hover:bg-stone-50">
              Manage public forms
            </Link>
          }
        />
        <StatStrip>
          <StatCard label="Camper registrations" value={totals.registrations} tone={totals.registrations ? "pending" : "neutral"} hint="Current intake only." />
          <StatCard label="Volunteer applications" value={totals.volunteers} tone={totals.volunteers ? "pending" : "neutral"} hint="Submitted through this camp's link." />
          <StatCard label="Standalone form responses" value={totals.custom} tone={totals.custom ? "pending" : "neutral"} hint="Responses not yet linked to a roster row." />
        </StatStrip>
        {totals.registrations + totals.volunteers + totals.custom === 0 && <NothingYet forms={forms} />}
        <RegistrationStatusPanel forms={forms} title="Your registration forms" />
        <IntakeClient registrations={registrationRows} volunteers={volunteerRows} custom={customRows} totals={totals} initialFlaggedOnly={flagged === "1"} />
      </PageShell>
    </>
  );
}


/** Zero rows is not a broken page: say whether the forms are open and where they are. */
function NothingYet({ forms }: { forms: FormStatus }) {
  const live = forms.rows.filter((row) => row.status.accepting && row.publicPath);
  const headline = !forms.campOpen
    ? "Registration is switched off, so nothing can come in yet."
    : live.length > 0
      ? "Registration is open. Nothing has come in yet."
      : "No form is taking registrations yet, so nothing has come in.";
  return (
    <div className="rounded-2xl border border-dashed border-stone-300 bg-white px-5 py-5 text-sm">
      <p className="font-semibold text-stone-900">{headline}</p>
      {live.length > 0 ? (
        <>
          <p className="mt-1 text-stone-600">New submissions show up here as soon as someone sends a form. Share these links:</p>
          <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
            {live.map((row) => (
              <li key={row.periodId}>
                <a href={row.publicPath!} target="_blank" rel="noreferrer" className="font-semibold text-forest-700 underline">
                  {row.name}
                </a>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="mt-1 text-stone-600">
          Turn registration on and publish a form in <Link href="/admin/forms" className="font-semibold text-forest-700 underline">Registration forms</Link>.
        </p>
      )}
    </div>
  );
}
