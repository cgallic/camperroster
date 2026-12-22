/* eslint-disable @typescript-eslint/no-explicit-any */
import type { FieldOption, FieldType, FormAudience, VisibleWhen } from "./forms.ts";
import { FAMILY_INTAKE_KEYS } from "./form-family-intake.ts";
import { REFERENCE_KEYS, VOLUNTEER_INTAKE_KEYS } from "./form-volunteer-intake.ts";

/**
 * The ready-made setup a brand-new camp opens with, so a director edits a camp
 * that is nearly finished instead of starting from a blank screen:
 *
 *   - this summer's season, made active, with one week (session)
 *   - eight cabins on that week (boys and girls, four grade bands)
 *   - a form for each of the five audiences, as UNPUBLISHED drafts the
 *     director reads, edits and publishes in Admin > Forms
 *   - the standard paperwork list, volunteer service areas and alert rules
 *   - the standard email wording (seeded by the caller from email.ts)
 *
 * Deliberately left out: prices. Tuition is real money, and a guessed price is
 * worse than the setup checklist saying "Enter the price".
 *
 * The plan is plain data (testable without a database); setUpStarterCamp writes
 * it, and skips a camp that already has a season so it never touches a camp
 * that has been set up, Camp Hope included.
 */

export type StarterField = {
  field_key: string;
  label: string;
  help_text: string | null;
  field_type: FieldType;
  required: boolean;
  options: FieldOption[];
  visible_when: VisibleWhen | null;
  section: string | null;
  repeat_count_field: string | null;
};

export type StarterForm = {
  audience: FormAudience;
  period_name: string;
  title: string;
  intro_text: string;
  success_text: string;
  fields: StarterField[];
};

export type StarterCabin = { name: string; gender: "male" | "female"; min_grade: number; max_grade: number; capacity: number; sort_order: number };

export type StarterPlan = {
  year: number;
  season: { year: number; name: string; forms_due_on: string; early_rate_ends_on: string };
  session: { name: string; start_date: string; end_date: string; min_grade: number; max_grade: number; capacity: number };
  cabins: StarterCabin[];
  forms: StarterForm[];
  /** Registration closes when camp starts. */
  closes_at: string;
};

/** The summer a camp signing up now is registering for: this year until August, next year from September. */
export function starterSeasonYear(today: Date = new Date()): number {
  return today.getUTCMonth() >= 8 ? today.getUTCFullYear() + 1 : today.getUTCFullYear();
}

function q(
  field_key: string,
  label: string,
  field_type: FieldType,
  required: boolean,
  extra: Partial<Omit<StarterField, "field_key" | "label" | "field_type" | "required">> = {},
): StarterField {
  return {
    field_key,
    label,
    help_text: extra.help_text ?? null,
    field_type,
    required,
    options: extra.options ?? [],
    visible_when: extra.visible_when ?? null,
    section: extra.section ?? null,
    repeat_count_field: extra.repeat_count_field ?? null,
  };
}

function ordinal(n: number): string {
  const s = n % 100 >= 11 && n % 100 <= 13 ? "th" : ({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[n % 10] ?? "th";
  return `${n}${s}`;
}

export const STARTER_MIN_GRADE = 1;
export const STARTER_MAX_GRADE = 12;

/** Stored values are plain numbers, which is what cabins are banded on. */
export const STARTER_GRADE_OPTIONS: FieldOption[] = Array.from({ length: STARTER_MAX_GRADE - STARTER_MIN_GRADE + 1 }, (_, i) => {
  const grade = STARTER_MIN_GRADE + i;
  return { value: String(grade), label: `${ordinal(grade)} grade` };
});

const SHIRT_SIZES = ["Youth S", "Youth M", "Youth L", "Adult S", "Adult M", "Adult L", "Adult XL", "Adult 2XL"];

export const STARTER_SERVICE_AREAS = [
  { code: "counselor", name: "Cabin counselor" },
  { code: "activities", name: "Activities" },
  { code: "kitchen", name: "Kitchen" },
  { code: "nurse", name: "Nurse or first aid" },
  { code: "lifeguard", name: "Lifeguard" },
  { code: "anywhere", name: "Wherever I'm needed" },
];

const K = FAMILY_INTAKE_KEYS;
const V = VOLUNTEER_INTAKE_KEYS;

function guardianQuestions(): StarterField[] {
  const section = "Parent or guardian";
  return [
    q(K.guardianFirstName, "First name", "text", true, { section }),
    q(K.guardianLastName, "Last name", "text", true, { section }),
    q(K.guardianEmail, "Email", "email", true, { section, help_text: "We send your confirmation and camp updates here." }),
    q(K.guardianPhone, "Cell phone", "phone", true, { section }),
    q(K.street, "Street address", "text", true, { section }),
    q(K.city, "City", "text", true, { section }),
    q(K.state, "State", "text", true, { section }),
    q(K.zip, "ZIP code", "text", true, { section }),
    q("second_guardian_name", "Second parent or guardian (name)", "text", false, { section }),
    q("second_guardian_phone", "Second parent or guardian (cell phone)", "phone", false, { section }),
  ];
}

function camperQuestions(seasonYear: number): StarterField[] {
  const section = "Camper";
  const repeat = { section, repeat_count_field: K.camperCount };
  return [
    q(K.camperCount, "How many campers are you registering?", "select", true, { options: ["1", "2", "3", "4", "5", "6"] }),
    q(K.camperFirstName, "Camper first name", "text", true, repeat),
    q(K.camperLastName, "Camper last name", "text", true, repeat),
    q(K.camperGender, "Gender", "select", true, { ...repeat, options: ["Male", "Female"], help_text: "Cabins are grouped by gender and grade." }),
    q(K.camperBirthDate, "Date of birth", "date", true, repeat),
    q(K.camperGrade, `Grade in fall ${seasonYear}`, "select", true, { ...repeat, options: STARTER_GRADE_OPTIONS, help_text: "The grade your camper will start after the summer." }),
    q("camper_shirt_size", "T-shirt size", "select", false, { ...repeat, options: SHIRT_SIZES }),
    q("camper_health_notes", "Allergies, medications or health needs", "textarea", false, {
      ...repeat,
      help_text: "Leave blank if none. Our nurse reads this before camp.",
    }),
    q("camper_cabin_request", "Cabin buddy request (optional)", "text", false, { ...repeat, help_text: "One friend's name. We do our best but can't promise." }),
  ];
}

function emergencyQuestions(): StarterField[] {
  const section = "Emergency contact";
  return [
    q("emergency_contact_name", "Emergency contact name", "text", true, { section, help_text: "Someone other than you we can reach during camp." }),
    q("emergency_contact_phone", "Emergency contact cell phone", "phone", true, { section }),
    q("emergency_contact_relationship", "Relationship to camper", "text", true, { section }),
  ];
}

function familyPermissionQuestions(): StarterField[] {
  const section = "Permissions";
  return [
    q("medical_treatment_consent", "I give permission for camp staff to get emergency medical treatment for my camper if I can't be reached.", "checkbox", true, { section }),
    q("photo_release", "Photos", "radio", true, {
      section,
      options: [
        { value: "Yes", label: "Camp may use photos of my camper in newsletters, on its website and on social media." },
        { value: "No", label: "Please don't use photos where my camper can be identified." },
      ],
    }),
    q("guardian_signature", "Parent or guardian signature", "signature", true, { section, help_text: "Type your full name or sign with your finger." }),
  ];
}

function volunteerBasics(): StarterField[] {
  const section = "About you";
  return [
    q(V.firstName, "First name", "text", true, { section }),
    q(V.lastName, "Last name", "text", true, { section }),
    q(V.email, "Email", "email", true, { section }),
    q(V.phone, "Cell phone", "phone", true, { section }),
    q(V.birthDate, "Date of birth", "date", true, { section }),
    q("volunteer_shirt_size", "T-shirt size", "select", false, { section, options: SHIRT_SIZES }),
  ];
}

function serviceQuestions(): StarterField[] {
  const section = "How you'd like to help";
  return [
    q(V.serviceArea, "Where would you most like to serve?", "select", true, { section, options: STARTER_SERVICE_AREAS.map((a) => a.name) }),
    q("volunteer_experience", "Tell us about any experience with kids or camps", "textarea", false, { section }),
    q("volunteer_health_notes", "Allergies, medications or health needs we should know about", "textarea", false, { section }),
  ];
}

function referenceQuestions(): StarterField[] {
  const section = "Reference";
  return [
    q(REFERENCE_KEYS.name, "Reference name", "text", true, { section, help_text: "Someone outside your family who knows you well, like a teacher, coach, pastor or boss." }),
    q(REFERENCE_KEYS.relationship, "How do they know you?", "text", true, { section }),
    q(REFERENCE_KEYS.phone, "Reference phone", "phone", true, { section }),
    q(REFERENCE_KEYS.email, "Reference email", "email", false, { section }),
  ];
}

function volunteerEmergency(): StarterField[] {
  const section = "Emergency contact";
  return [
    q("emergency_contact_name", "Emergency contact name", "text", true, { section }),
    q("emergency_contact_phone", "Emergency contact cell phone", "phone", true, { section }),
  ];
}

function adultAgreement(): StarterField[] {
  const section = "Agreement";
  return [
    q("background_check_consent", "I agree to a background check before serving with children.", "checkbox", true, { section }),
    q("code_of_conduct", "I will follow the camp's code of conduct and child safety rules.", "checkbox", true, { section }),
    q(V.comments, "Anything else we should know?", "textarea", false, { section }),
    q("volunteer_signature", "Signature", "signature", true, { section, help_text: "Type your full name or sign with your finger." }),
  ];
}

function teenParentQuestions(): StarterField[] {
  const section = "Parent or guardian permission";
  return [
    q("parent_name", "Parent or guardian name", "text", true, { section }),
    q("parent_email", "Parent or guardian email", "email", true, { section }),
    q("parent_phone", "Parent or guardian cell phone", "phone", true, { section }),
    q("parent_permission", "As the parent or guardian, I give permission for my teen to volunteer and for emergency medical treatment if I can't be reached.", "checkbox", true, { section }),
    q("parent_signature", "Parent or guardian signature", "signature", true, { section, help_text: "Type your full name or sign with your finger." }),
  ];
}

const FAMILY_SUCCESS =
  "Thank you! Your registration is in. You'll get a confirmation email in a few minutes.\n\nWe'll email you with your camper's cabin, what to bring and any forms still needed.";
const VOLUNTEER_SUCCESS =
  "Thank you for offering to serve! Your application is in, and we'll be in touch after we review it and talk to your reference.";

export function starterForms(seasonYear: number): StarterForm[] {
  const family = (audience: "new_family" | "returning_family"): StarterForm => {
    const isNew = audience === "new_family";
    return {
      audience,
      period_name: isNew ? "New families" : "Returning families",
      title: `${isNew ? "New family" : "Returning family"} registration ${seasonYear}`,
      intro_text: isNew
        ? "Welcome! This takes about 10 minutes. Register all of your campers on one form. Have each camper's date of birth and any health needs handy."
        : "Welcome back! Register all of your campers on one form. It takes about 5 minutes.",
      success_text: FAMILY_SUCCESS,
      fields: [
        ...guardianQuestions(),
        ...camperQuestions(seasonYear),
        ...emergencyQuestions(),
        ...familyPermissionQuestions(),
        ...(isNew ? [q("how_did_you_hear", "How did you hear about camp?", "text", false)] : []),
      ],
    };
  };
  return [
    family("new_family"),
    family("returning_family"),
    {
      audience: "new_adult",
      period_name: "New adult volunteers",
      title: `Adult volunteer application ${seasonYear}`,
      intro_text: "Thank you for wanting to serve. Volunteers must be 18 or older by the first day of camp.",
      success_text: VOLUNTEER_SUCCESS,
      fields: [...volunteerBasics(), ...serviceQuestions(), ...referenceQuestions(), ...volunteerEmergency(), ...adultAgreement()],
    },
    {
      audience: "returning_adult",
      period_name: "Returning adult volunteers",
      title: `Returning adult volunteer ${seasonYear}`,
      intro_text: "Welcome back! Tell us where you'd like to serve this year.",
      success_text: VOLUNTEER_SUCCESS,
      fields: [...volunteerBasics(), ...serviceQuestions(), ...volunteerEmergency(), ...adultAgreement()],
    },
    {
      audience: "teen_volunteer",
      period_name: "Teen volunteers",
      title: `Teen volunteer application ${seasonYear}`,
      intro_text: "For volunteers under 18. A parent or guardian finishes the last section.",
      success_text: VOLUNTEER_SUCCESS,
      fields: [
        ...volunteerBasics(),
        q("teen_school_grade", "Grade in the fall", "select", true, { section: "About you", options: ["8", "9", "10", "11", "12"] }),
        ...serviceQuestions(),
        ...referenceQuestions(),
        ...teenParentQuestions(),
      ],
    },
  ];
}

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

/** The second Sunday of July, a common start for a week of overnight camp. Directors change it. */
function secondSundayOfJuly(year: number): Date {
  const first = new Date(Date.UTC(year, 6, 1));
  const offset = (7 - first.getUTCDay()) % 7;
  return new Date(Date.UTC(year, 6, 1 + offset + 7));
}

function isoDate(d: Date): string {
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

export function starterCabins(): StarterCabin[] {
  const bands: Array<[number, number]> = [[1, 3], [4, 6], [7, 9], [10, 12]];
  const cabins: StarterCabin[] = [];
  bands.forEach(([min, max], i) => {
    for (const gender of ["male", "female"] as const) {
      cabins.push({
        name: `${gender === "male" ? "Boys" : "Girls"} grades ${min}-${max}`,
        gender,
        min_grade: min,
        max_grade: max,
        capacity: 12,
        sort_order: (i + 1) * 10 + (gender === "female" ? 1 : 0),
      });
    }
  });
  return cabins;
}

export function starterPlan(today: Date = new Date()): StarterPlan {
  const year = starterSeasonYear(today);
  const start = secondSundayOfJuly(year);
  const end = new Date(start.getTime() + 5 * 86_400_000);
  const cabins = starterCabins();
  return {
    year,
    season: { year, name: `Summer ${year}`, forms_due_on: `${year}-06-01`, early_rate_ends_on: `${year}-04-01` },
    session: {
      name: "Week 1",
      start_date: isoDate(start),
      end_date: isoDate(end),
      min_grade: STARTER_MIN_GRADE,
      max_grade: STARTER_MAX_GRADE,
      capacity: cabins.reduce((sum, c) => sum + c.capacity, 0),
    },
    cabins,
    forms: starterForms(year),
    closes_at: `${isoDate(start)}T00:00:00Z`,
  };
}

/** Paperwork most camps collect. Directors switch off or rename what they don't use. */
export const STARTER_DOCUMENT_TYPES = [
  { code: "camper_medical", name: "Medical form", applies_to: "camper", is_required: true, requires_upload: false, requires_signature: true, validity_months: null, display_order: 10 },
  { code: "camper_insurance", name: "Insurance card (both sides)", applies_to: "camper", is_required: false, requires_upload: true, requires_signature: false, validity_months: null, display_order: 20 },
  { code: "camper_liability", name: "Liability waiver", applies_to: "camper", is_required: true, requires_upload: false, requires_signature: true, validity_months: null, display_order: 30 },
  { code: "teen_medical", name: "Medical form", applies_to: "teen_volunteer", is_required: true, requires_upload: false, requires_signature: true, validity_months: null, display_order: 10 },
  { code: "teen_liability", name: "Liability waiver", applies_to: "teen_volunteer", is_required: true, requires_upload: false, requires_signature: true, validity_months: null, display_order: 20 },
  { code: "adult_background", name: "Background check", applies_to: "adult_volunteer", is_required: true, requires_upload: true, requires_signature: false, validity_months: 24, display_order: 10 },
  { code: "adult_child_safety", name: "Child safety training", applies_to: "adult_volunteer", is_required: true, requires_upload: true, requires_signature: false, validity_months: 24, display_order: 20 },
  { code: "adult_medical", name: "Adult medical form", applies_to: "adult_volunteer", is_required: false, requires_upload: false, requires_signature: true, validity_months: null, display_order: 30 },
];

/** Alerts that draft into the review queue; nothing auto-sends. */
export const STARTER_NOTIFICATION_RULES = ["cabin_two_from_cap", "waitlisted", "registration_incomplete_3d", "payment_due_soon", "payment_late"];

export type StarterResult =
  | { status: "skipped"; reason: string }
  | { status: "created"; seasonId: string; sessionId: string; forms: number; cabins: number; warnings: string[] };

/**
 * Writes the plan for one camp. Safe to call on any camp: a camp that already
 * has a season is left alone. The core (season, week, cabins, periods, forms)
 * must all land or none of it stays; the extras (paperwork, service areas,
 * alerts) are best effort and reported as warnings.
 */
export async function setUpStarterCamp(db: any, campId: string, today: Date = new Date()): Promise<StarterResult> {
  const { count, error: countError } = await db.from("seasons").select("id", { count: "exact", head: true }).eq("camp_id", campId);
  if (countError) throw new Error(countError.message);
  if ((count ?? 0) > 0) return { status: "skipped", reason: "This camp already has a season." };

  const plan = starterPlan(today);
  let seasonId: string | null = null;
  let sessionId: string | null = null;

  try {
    const { data: season, error: seasonError } = await db
      .from("seasons")
      .insert({ ...plan.season, camp_id: campId, is_active: true })
      .select("id")
      .single();
    if (seasonError) throw new Error(seasonError.message);
    seasonId = season.id as string;

    const { data: session, error: sessionError } = await db
      .from("camp_sessions")
      .insert({ ...plan.session, camp_id: campId, organization_id: null, is_active: true, price_cents: 0, deposit_cents: 0 })
      .select("id")
      .single();
    if (sessionError) throw new Error(sessionError.message);
    sessionId = session.id as string;

    const { error: cabinError } = await db
      .from("cabins")
      .insert(plan.cabins.map((c) => ({ ...c, camp_id: campId, session_id: sessionId })));
    if (cabinError) throw new Error(cabinError.message);

    for (const form of plan.forms) {
      const { data: period, error: periodError } = await db
        .from("registration_periods")
        .insert({ camp_id: campId, season_id: seasonId, audience: form.audience, name: form.period_name, opens_at: null, closes_at: plan.closes_at, visibility: "public" })
        .select("id")
        .single();
      if (periodError) throw new Error(periodError.message);

      const { data: def, error: defError } = await db
        .from("form_definitions")
        .insert({ camp_id: campId, period_id: period.id, version: 1, title: form.title, intro_text: form.intro_text, success_text: form.success_text, published_at: null })
        .select("id")
        .single();
      if (defError) throw new Error(defError.message);

      const { error: fieldError } = await db.from("form_fields").insert(
        form.fields.map((f, i) => ({ ...f, camp_id: campId, form_id: def.id, display_order: i })),
      );
      if (fieldError) throw new Error(fieldError.message);
    }
  } catch (err) {
    // The season cascades to its periods, forms and questions; the week to its cabins.
    if (sessionId) await db.from("camp_sessions").delete().eq("id", sessionId).eq("camp_id", campId);
    if (seasonId) await db.from("seasons").delete().eq("id", seasonId).eq("camp_id", campId);
    throw err;
  }

  const warnings: string[] = [];
  const extras: Array<[string, string, Record<string, unknown>[]]> = [
    ["document_types", "camp_id,code", STARTER_DOCUMENT_TYPES.map((d) => ({ ...d, camp_id: campId }))],
    ["service_areas", "camp_id,code", STARTER_SERVICE_AREAS.map((a, i) => ({ ...a, camp_id: campId, display_order: (i + 1) * 10 }))],
    ["notification_rules", "camp_id,trigger_code", STARTER_NOTIFICATION_RULES.map((trigger_code) => ({ camp_id: campId, trigger_code, auto_send: false, is_enabled: true }))],
  ];
  for (const [table, onConflict, rows] of extras) {
    try {
      const { error } = await db.from(table).upsert(rows, { onConflict, ignoreDuplicates: true });
      if (error) warnings.push(`${table}: ${error.message}`);
    } catch (err) {
      warnings.push(`${table}: ${(err as Error).message}`);
    }
  }

  return { status: "created", seasonId: seasonId!, sessionId: sessionId!, forms: plan.forms.length, cabins: plan.cabins.length, warnings };
}
