/* eslint-disable @typescript-eslint/no-explicit-any */

/**
 * Loads what a custom report runs on: this season's people (the same rows the
 * workbooks use, so a camper's status and cabin match every other file), their
 * health profile, and their answers to this season's forms.
 *
 * Everything reads through the caller's Supabase client and filters on
 * camp_id, so RLS decides what lands in the report. A registrar, for one,
 * cannot read health profiles, so those columns come back blank for them.
 */

import { loadExportData, type PersonRow } from "./exports";
import { withoutPastVolunteers } from "./mail-audiences";
import { STATUS_LABELS, TIMING_LABELS, WHO_LABELS } from "./registration-status";
import { FAMILY_INTAKE_KEYS, isFamilyAudience } from "./form-family-intake";
import type { FormAnswers, FormAudience } from "./forms";
import {
  answersForCamper,
  builtInFields,
  formQuestionFields,
  type FormFieldRow,
  type ReportField,
  type ReportPopulation,
  type ReportRow,
  type SubmissionForCampers,
} from "./custom-reports";

type Db = { from: (t: string) => any };

export type ReportCatalog = Record<ReportPopulation, ReportField[]>;

type SeasonForms = {
  formIds: string[];
  family: { title: string; fields: FormFieldRow[] }[];
  volunteer: { title: string; fields: FormFieldRow[] }[];
  audienceByForm: Map<string, FormAudience>;
};

/** The active season's forms and their questions, live versions first. */
async function loadSeasonForms(db: Db, campId: string): Promise<SeasonForms> {
  const empty: SeasonForms = { formIds: [], family: [], volunteer: [], audienceByForm: new Map() };
  const { data: season } = await db
    .from("seasons")
    .select("id")
    .eq("camp_id", campId)
    .eq("is_active", true)
    .limit(1)
    .maybeSingle();
  if (!season?.id) return empty;

  const { data: periods } = await db
    .from("registration_periods")
    .select("id, audience")
    .eq("camp_id", campId)
    .eq("season_id", season.id);
  const audienceByPeriod = new Map<string, FormAudience>(((periods ?? []) as any[]).map((p) => [p.id, p.audience]));
  if (!audienceByPeriod.size) return empty;

  const { data: definitions } = await db
    .from("form_definitions")
    .select("id, period_id, version, title, published_at")
    .eq("camp_id", campId)
    .in("period_id", [...audienceByPeriod.keys()]);
  const defs = ((definitions ?? []) as any[]).sort(
    (a, b) => Number(Boolean(b.published_at)) - Number(Boolean(a.published_at)) || b.version - a.version,
  );
  if (!defs.length) return empty;

  const { data: fieldRows } = await db
    .from("form_fields")
    .select("form_id, field_key, label, field_type, options, display_order")
    .eq("camp_id", campId)
    .in(
      "form_id",
      defs.map((d) => d.id),
    );
  const fieldsByForm = new Map<string, FormFieldRow[]>();
  for (const f of (fieldRows ?? []) as any[]) {
    fieldsByForm.set(f.form_id, [...(fieldsByForm.get(f.form_id) ?? []), f]);
  }

  const out: SeasonForms = { ...empty, formIds: defs.map((d) => d.id), audienceByForm: new Map() };
  for (const d of defs) {
    const audience = audienceByPeriod.get(d.period_id) as FormAudience;
    out.audienceByForm.set(d.id, audience);
    const entry = { title: d.title ?? "Form", fields: fieldsByForm.get(d.id) ?? [] };
    (isFamilyAudience(audience) ? out.family : out.volunteer).push(entry);
  }
  return out;
}

/** Name, grade and gender are already built in; the form copies of them would only repeat. */
const BUILT_IN_FORM_KEYS = new Set<string>([
  FAMILY_INTAKE_KEYS.camperFirstName,
  FAMILY_INTAKE_KEYS.camperLastName,
  FAMILY_INTAKE_KEYS.camperGender,
  FAMILY_INTAKE_KEYS.camperGrade,
  FAMILY_INTAKE_KEYS.camperCount,
]);

function catalogFrom(
  forms: SeasonForms,
  opts: {
    cabins: { id: string; name: string }[];
    genders: string[];
    serviceAreas: { id: string; name: string }[];
  },
): ReportCatalog {
  const asOptions = (labels: Record<string, string>) => Object.entries(labels).map(([value, label]) => ({ value, label }));
  const cabins = opts.cabins.map((c) => ({ value: c.name, label: c.name }));
  const builtIn = {
    gender: opts.genders.map((g) => ({ value: g, label: g })),
    cabin: cabins,
    status: asOptions(STATUS_LABELS),
    who: asOptions(WHO_LABELS),
    population: [
      { value: "teen_volunteer", label: "Teen" },
      { value: "adult_volunteer", label: "Adult" },
    ],
    serviceAreas: opts.serviceAreas.map((s) => ({ value: s.name, label: s.name })),
    timing: asOptions(TIMING_LABELS),
  };
  return {
    campers: [
      ...builtInFields("campers", builtIn),
      ...formQuestionFields(forms.family).filter((f) => !BUILT_IN_FORM_KEYS.has(f.key.slice(2))),
    ],
    volunteers: [...builtInFields("volunteers", builtIn), ...formQuestionFields(forms.volunteer)],
  };
}

/** The fields the report builder offers, without loading anybody's answers. */
export async function loadReportCatalog(db: Db, campId: string): Promise<ReportCatalog> {
  const [forms, { data: cabins }, { data: areas }, { data: campers }] = await Promise.all([
    loadSeasonForms(db, campId),
    db.from("cabins").select("id, name, sort_order").eq("camp_id", campId).order("sort_order"),
    db.from("service_areas").select("id, name, display_order").eq("camp_id", campId).order("display_order"),
    db.from("campers").select("gender").eq("camp_id", campId),
  ]);
  const genders = [...new Set(((campers ?? []) as any[]).map((c) => c.gender).filter(Boolean) as string[])].sort();
  return catalogFrom(forms, {
    cabins: ((cabins ?? []) as any[]).filter((c) => c.name).map((c) => ({ id: c.id, name: c.name })),
    genders,
    serviceAreas: ((areas ?? []) as any[]).map((a) => ({ id: a.id, name: a.name })),
  });
}

export type ReportData = {
  catalog: ReportCatalog;
  rows: Record<ReportPopulation, ReportRow[]>;
  /** The person behind each row id, for building a mail list. */
  people: Map<string, PersonRow>;
};

function prefixed(answers: FormAnswers): Record<string, FormAnswers[string]> {
  const out: Record<string, FormAnswers[string]> = {};
  for (const [k, v] of Object.entries(answers)) out[`f:${k}`] = v;
  return out;
}

/** Every row a report could show, for both populations. */
export async function loadReportData(db: Db, campId: string, today = new Date()): Promise<ReportData> {
  const [exportData, forms, { data: health }] = await Promise.all([
    loadExportData(db, campId, today),
    loadSeasonForms(db, campId),
    db
      .from("health_profiles")
      .select(
        "camper_id, has_allergies, allergy_details, has_epipen, epipen_location, dietary_restrictions, " +
          "has_medications, medication_details, medical_conditions, special_care_notes, physician_name, physician_phone",
      )
      .eq("camp_id", campId),
  ]);

  const { data: submissionRows } = forms.formIds.length
    ? await db
        .from("form_submissions")
        .select("form_id, registration_id, staff_application_id, answers, submitted_at")
        .eq("camp_id", campId)
        .in("form_id", forms.formIds)
    : { data: [] };

  // Filter-built lists mean this season's people; past volunteers on file stay off.
  const people = withoutPastVolunteers(exportData.people);
  const byId = new Map(people.map((p) => [p.id, p]));
  const familyByReg = new Map(exportData.people.filter((p) => p.population === "camper").map((p) => [p.id, p.familyId]));
  const healthByCamper = new Map<string, any>(((health ?? []) as any[]).map((h) => [h.camper_id, h]));

  const familySubmissions: SubmissionForCampers[] = [];
  const volunteerSubmissions = new Map<string, { answers: FormAnswers; submittedAt: string | null }[]>();
  for (const s of (submissionRows ?? []) as any[]) {
    const answers = (s.answers && typeof s.answers === "object" ? s.answers : {}) as FormAnswers;
    if (s.staff_application_id) {
      volunteerSubmissions.set(s.staff_application_id, [
        ...(volunteerSubmissions.get(s.staff_application_id) ?? []),
        { answers, submittedAt: s.submitted_at ?? null },
      ]);
    } else if (s.registration_id) {
      familySubmissions.push({
        registrationId: s.registration_id,
        familyId: familyByReg.get(s.registration_id) ?? null,
        answers,
        submittedAt: s.submitted_at ?? null,
      });
    }
  }

  const campers: ReportRow[] = [];
  const volunteers: ReportRow[] = [];
  for (const p of people) {
    if (p.population === "camper") {
      const h = p.camperId ? healthByCamper.get(p.camperId) : null;
      const answers = answersForCamper(familySubmissions, {
        registrationId: p.id,
        familyId: p.familyId,
        firstName: p.firstName,
        lastName: p.lastName,
        birthDate: p.birthDate,
      });
      campers.push({
        id: p.id,
        values: {
          ...prefixed(answers),
          "b:fullName": p.fullName,
          "b:firstName": p.firstName,
          "b:lastName": p.lastName,
          "b:preferredName": p.preferredName,
          "b:gender": p.gender,
          "b:grade": p.grade,
          "b:age": p.age,
          "b:birthDate": p.birthDate ? p.birthDate.slice(0, 10) : null,
          "b:cabin": p.cabinName,
          "b:status": p.status,
          "b:who": p.who,
          "b:returning": p.isReturning,
          "b:waitlisted": p.isWaitlisted,
          "b:guardianName": p.guardianName,
          "b:guardianEmail": p.guardianEmail,
          "b:guardianPhone": p.guardianPhone,
          "b:householdName": p.householdName,
          "b:hasAllergies": h ? Boolean(h.has_allergies) : null,
          "b:allergyDetails": h?.allergy_details ?? null,
          "b:hasEpipen": h ? Boolean(h.has_epipen) : null,
          "b:epipenLocation": h?.epipen_location ?? null,
          "b:dietaryRestrictions": h?.dietary_restrictions ?? null,
          "b:hasMedications": h ? Boolean(h.has_medications) : null,
          "b:medicationDetails": h?.medication_details ?? null,
          "b:medicalConditions": h?.medical_conditions ?? null,
          "b:specialCareNotes": h?.special_care_notes ?? null,
          "b:physicianName": h?.physician_name ?? null,
          "b:physicianPhone": h?.physician_phone ?? null,
        },
      });
    } else {
      const answers: FormAnswers = {};
      const sheets = (volunteerSubmissions.get(p.id) ?? []).sort((a, b) =>
        String(a.submittedAt ?? "").localeCompare(String(b.submittedAt ?? "")),
      );
      for (const s of sheets) Object.assign(answers, s.answers);
      volunteers.push({
        id: p.id,
        values: {
          ...prefixed(answers),
          "b:fullName": p.fullName,
          "b:firstName": p.firstName,
          "b:lastName": p.lastName,
          "b:email": p.email,
          "b:phone": p.phone,
          "b:age": p.age,
          "b:population": p.population,
          "b:roleApplied": p.roleApplied,
          "b:serviceAreas": p.serviceAreas,
          "b:cabin": p.cabinName,
          "b:timing": p.timing,
          "b:status": p.status,
          "b:returning": p.isReturning,
          "b:backgroundStatus": p.backgroundStatus,
          "b:firstTimeCounselor": p.isFirstTimeCounselor,
        },
      });
    }
  }

  const catalog = catalogFrom(forms, {
    cabins: exportData.cabins.map((c) => ({ id: c.cabinId, name: c.name })),
    genders: [...new Set(people.map((p) => p.gender).filter(Boolean) as string[])].sort(),
    serviceAreas: exportData.serviceAreas,
  });

  return { catalog, rows: { campers, volunteers }, people: byId };
}
