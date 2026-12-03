import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import {
  canViewPeriod,
  checkAudienceAge,
  normalizeOptions,
  pickKnownAnswers,
  validateSubmission,
  type FormAnswers,
  type FormAudience,
  type FormField,
  type RegistrationPeriod,
} from "@/lib/forms";
import { buildFamilyIntake, formSupportsFamilyIntake, isFamilyAudience } from "@/lib/form-family-intake";
import { campStartsOn, priceFamilyInvoice } from "@/lib/invoicing";
import { issueIntakeToken } from "@/lib/signed-payload";
import { queueConfirmationMessages, type ConfirmationPayment } from "@/lib/form-confirmation";
import { loadPaymentContext } from "@/lib/family-payments-server";
import { loadPeriodAccess } from "@/lib/registration-invites";
import { buildVolunteerApplication, buildVolunteerReference, isVolunteerAudience } from "@/lib/form-volunteer-intake";
import { placeNewRegistrations } from "@/lib/intake-placement";
import { createUploadLinks, uploadLinkPath, uploadLinkUrl } from "@/lib/upload-links";
import { siteOrigin } from "@/lib/staff-invitations";
import { attachRegistrations, evaluateFlags, type RaisedFlag } from "@/lib/form-flags";
import { readCampFeatures } from "@/lib/camp-features";
import { heldRegistrationIds, registrationsToPlace } from "@/lib/camper-review";

/**
 * Public intake for admin-built forms. There is no session here by definition,
 * so this runs on the service client — which means every check the browser did
 * gets done again: the form must be published, the window open (or the token
 * right), and the answers must pass the same validator.
 *
 * A family form that asks the household questions (see FAMILY_INTAKE_KEYS)
 * goes further: it creates the family, one camper and registration per
 * repeated camper block, and the household invoice priced from the camp's
 * tiers. Anything else is stored as a form response, as before.
 */
export async function POST(req: Request) {
  let body: { form_id?: string; token?: string | null; answers?: FormAnswers };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Malformed request." }, { status: 400 });
  }

  const formId = typeof body.form_id === "string" ? body.form_id : null;
  if (!formId) return NextResponse.json({ error: "Missing form." }, { status: 400 });

  const supabase = createAdminClient();

  const { data: definition } = await supabase
    .from("form_definitions")
    .select("id, camp_id, period_id, published_at")
    .eq("id", formId)
    .maybeSingle();

  if (!definition || !definition.published_at) {
    return NextResponse.json({ error: "This form is no longer accepting responses." }, { status: 404 });
  }

  const { data: periodRow } = await supabase
    .from("registration_periods")
    .select("*")
    .eq("id", definition.period_id)
    .maybeSingle();
  const period = periodRow as RegistrationPeriod | null;

  // The director's switch and personal invites are enforced here, not only on
  // the page: a closed camp turns away everything but a live invite.
  const token = typeof body.token === "string" ? body.token : null;
  const access = period
    ? await loadPeriodAccess(supabase, definition.camp_id, period.id, token)
    : { campOpen: false, inviteId: null };
  if (
    !period ||
    period.camp_id !== definition.camp_id ||
    !canViewPeriod(period, token, new Date(), { campOpen: access.campOpen, invited: Boolean(access.inviteId) })
  ) {
    return NextResponse.json({ error: "Registration for this form is closed." }, { status: 403 });
  }

  const { data: fieldRows } = await supabase
    .from("form_fields")
    .select("*")
    .eq("form_id", definition.id)
    .order("display_order");

  const fields = ((fieldRows as FormField[] | null) ?? []).map((f) => ({
    ...f,
    options: normalizeOptions(f.options),
  }));

  const answers = pickKnownAnswers(fields, (body.answers ?? {}) as FormAnswers);

  const result = validateSubmission(fields, answers);
  if (!result.ok) {
    return NextResponse.json({ error: "Some answers need attention.", errors: result.errors }, { status: 422 });
  }

  // Someone who is still a teen at camp time does not belong on the adult form,
  // whatever the client let them pick. Age is measured on the first day of
  // camp (the earliest active session, the same week intake and invoicing use),
  // not the day registration opens; the window date is only a fallback for a
  // camp with no session set up yet.
  const dobKey = fields.find((f) => f.field_type === "date" && /birth|dob/i.test(f.field_key))?.field_key;
  const dob = dobKey ? answers[dobKey] : null;
  const firstDay = dob ? await campStartsOn(supabase, definition.camp_id) : null;
  const campStart = firstDay ?? period.opens_at ?? new Date().toISOString();
  const ageGuard = checkAudienceAge(period.audience as FormAudience, dob ? String(dob) : null, campStart);
  if (!ageGuard.ok) {
    return NextResponse.json(
      {
        error: ageGuard.reason,
        errors: dobKey ? { [dobKey]: ageGuard.reason } : undefined,
        suggestedAudience: ageGuard.suggestedAudience,
      },
      { status: 422 }
    );
  }

  if (isFamilyAudience(period.audience as FormAudience) && formSupportsFamilyIntake(fields)) {
    return createHousehold(req, supabase, definition, answers, fields, access.inviteId);
  }

  // A volunteer form that asks the applicant questions (VOLUNTEER_INTAKE_KEYS)
  // also becomes a staff application, linked from its answer sheet, so the
  // office sees the volunteer on intake, documents and meeting sign-in.
  const application = isVolunteerAudience(period.audience) ? buildVolunteerApplication(period.audience as FormAudience, answers) : null;
  let staffApplicationId: string | null = null;
  if (application) {
    const { data: app, error: appError } = await supabase
      .from("staff_applications")
      .insert({ ...application, camp_id: definition.camp_id, status: "application_submitted" })
      .select("id")
      .single();
    if (appError || !app) {
      console.error("Volunteer form could not create a staff application:", appError);
      return NextResponse.json({ error: "We could not save that application. Nothing was saved." }, { status: 500 });
    }
    staffApplicationId = app.id;

    // The reference goes on the reference queue the way /api/volunteer files
    // it. A reference that cannot be saved must not lose the application: the
    // raw answer is already in its notes for the office to follow up.
    const reference = buildVolunteerReference(answers);
    if (reference) {
      const { error: refError } = await supabase.from("staff_references").insert({
        ...reference,
        camp_id: definition.camp_id,
        application_id: app.id,
        status: "call_scheduled",
      });
      if (refError) console.error("Volunteer form saved but its reference could not be filed:", refError);
    }
  }

  const { data: inserted, error } = await supabase
    .from("form_submissions")
    .insert({
      camp_id: definition.camp_id,
      form_id: definition.id,
      staff_application_id: staffApplicationId,
      answers,
      submitted_at: new Date().toISOString(),
    })
    .select("id")
    .single();

  if (error || !inserted) {
    if (staffApplicationId) await supabase.from("staff_applications").delete().eq("id", staffApplicationId);
    return NextResponse.json({ error: "We could not save that submission." }, { status: 500 });
  }

  await storeFlags(supabase, definition.camp_id, inserted.id, evaluateFlags(fields, answers));
  await queueConfirmationMessages(supabase, definition.camp_id, definition.id, fields, answers);
  await noteInviteUse(supabase, access.inviteId);
  return NextResponse.json({ ok: true, submission_id: inserted.id });
}

type Db = ReturnType<typeof createAdminClient>;

/**
 * Records the answers that need leadership review on the submission. Written
 * after the save so it can never block or undo one, and tolerant of the
 * flags column not being migrated yet. Acceptance is not changed.
 */
async function storeFlags(supabase: Db, campId: string, submissionId: string | null | undefined, flags: RaisedFlag[]) {
  if (!submissionId || flags.length === 0) return;
  try {
    const { error } = await supabase
      .from("form_submissions")
      .update({ flags })
      .eq("id", submissionId)
      .eq("camp_id", campId);
    if (error) console.error("Submission saved but its review flags could not be stored:", error.message);
  } catch (flagError) {
    console.error("Submission saved but its review flags could not be stored:", flagError);
  }
}

/**
 * Marks the campers whose answers raised a flag as waiting for leadership
 * review, unless the camp switched that off. Returns the registrations to
 * leave out of cabin placement (held now, or already decided by leadership on
 * an earlier copy of this submission) and whether any is waiting for review,
 * which changes the family's receipt. Before the review column
 * is migrated (or on any error) nothing is held and every camper is placed as
 * before, so no one is left unplaced with no sign of why.
 */
async function holdFlaggedCampers(
  supabase: Db,
  campId: string,
  flags: RaisedFlag[],
): Promise<{ skipPlacement: string[]; underReview: boolean }> {
  const none = { skipPlacement: [] as string[], underReview: false };
  if (heldRegistrationIds(flags, true).length === 0) return none;
  try {
    // Read on its own so a database without the features column still holds.
    const { data: camp, error: featureError } = await supabase.from("camps").select("features").eq("id", campId).maybeSingle();
    const features = readCampFeatures(featureError ? null : (camp as { features?: unknown } | null)?.features);
    const held = heldRegistrationIds(flags, features.hold_flagged_campers);
    if (held.length === 0) return none;

    // A replayed submission keeps a decision already made. review_status is
    // selected on purpose: some PostgREST versions apply the or() filter again
    // to the returned rows, and fail when the filtered column is not in them.
    const { data, error } = await supabase
      .from("registrations")
      .update({ review_status: "needs_review" })
      .eq("camp_id", campId)
      .in("id", held)
      .or("review_status.is.null,review_status.eq.needs_review")
      .select("id, review_status");
    if (error) {
      console.error("Flagged campers could not be held for review; placing them as usual:", error.message);
      return none;
    }
    return { skipPlacement: held, underReview: (data ?? []).length > 0 };
  } catch (holdError) {
    console.error("Flagged campers could not be held for review; placing them as usual:", holdError);
    return none;
  }
}

/**
 * The guardian's first name for the receipt greeting, and the first names of
 * campers who went on the waitlist. Never fails the submission: without them
 * the receipt reads as before.
 */
async function receiptFamilyDetails(
  supabase: Db,
  campId: string,
  familyId: string,
  waitlistedIds: string[],
  registrationIds: string[],
): Promise<{ greetingName: string | null; waitlistedCampers: string[]; everyoneWaitlisted: boolean }> {
  const out = { greetingName: null as string | null, waitlistedCampers: [] as string[], everyoneWaitlisted: false };
  try {
    const [{ data: guardian }, { data: regs }] = await Promise.all([
      supabase.from("guardians").select("first_name").eq("camp_id", campId).eq("family_id", familyId).order("created_at").limit(1).maybeSingle(),
      waitlistedIds.length
        ? supabase.from("registrations").select("id, campers(legal_first_name)").eq("camp_id", campId).in("id", waitlistedIds)
        : Promise.resolve({ data: [] as any[] }),
    ]);
    out.greetingName = (guardian as { first_name?: string | null } | null)?.first_name?.trim() || null;
    out.waitlistedCampers = ((regs ?? []) as any[])
      .map((r) => (Array.isArray(r.campers) ? r.campers[0] : r.campers)?.legal_first_name ?? "")
      .filter(Boolean);
    out.everyoneWaitlisted = waitlistedIds.length > 0 && registrationIds.every((id) => waitlistedIds.includes(id));
  } catch (detailError) {
    console.error("Receipt details could not be read; sending the plain receipt:", detailError);
  }
  return out;
}

/** Counts a submission against the invite that admitted it. Never fails the submission. */
async function noteInviteUse(supabase: Db, inviteId: string | null) {
  if (!inviteId) return;
  const { error } = await supabase.rpc("note_registration_invite_use", { p_invite_id: inviteId });
  if (error) console.error("Could not record registration invite use:", error.message);
}

async function createHousehold(
  req: Request,
  supabase: Db,
  definition: { id: string; camp_id: string },
  answers: FormAnswers,
  fields: FormField[],
  inviteId: string | null
) {
  const intake = buildFamilyIntake(fields, answers);
  if (!intake.ok) {
    return NextResponse.json({ error: "Some answers need attention.", errors: intake.errors }, { status: 422 });
  }

  const idempotencyKey = (req.headers.get("idempotency-key") ?? "").trim();
  if (idempotencyKey.length < 8 || idempotencyKey.length > 200) {
    return NextResponse.json({ error: "Please reload the page and submit again. Nothing was saved." }, { status: 400 });
  }

  const { data: result, error } = await supabase.rpc("create_form_family_intake", {
    p_camp_id: definition.camp_id,
    p_form_id: definition.id,
    p_idempotency_key: idempotencyKey,
    p_payload: { ...intake.payload, answers },
  });

  if (error || !result) {
    if (error?.code === "40001") {
      return NextResponse.json({ error: "That registration is already being saved. Please wait a moment." }, { status: 409 });
    }
    if (error?.code === "23503") {
      return NextResponse.json(
        { error: "Registration is not set up yet: the camp has no active session. Nothing was saved." },
        { status: 503 }
      );
    }
    console.error("Family form intake failed:", error);
    return NextResponse.json({ error: "We could not save that registration. Nothing was saved." }, { status: 500 });
  }

  const created = result as {
    family_id: string;
    season_id: string;
    camper_ids: string[];
    registration_ids: string[];
    submission_id: string;
  };

  const flags = attachRegistrations(evaluateFlags(fields, answers), created.registration_ids ?? []);
  const held = await holdFlaggedCampers(supabase, definition.camp_id, flags);

  // New campers go straight into a matching cabin, or onto its waitlist, so
  // the cabin board is right without anyone pressing a button. A camper held
  // for review is placed when leadership accepts them. A placement failure
  // must not undo a saved registration; the board can place them.
  let waitlistedIds: string[] = [];
  try {
    const outcomes = await placeNewRegistrations(
      supabase,
      definition.camp_id,
      created.season_id ?? null,
      registrationsToPlace(created.registration_ids ?? [], held.skipPlacement),
    );
    waitlistedIds = outcomes.filter((o) => o.waitlisted).map((o) => o.registrationId);
  } catch (placementError) {
    console.error("Family form intake saved but campers could not be placed:", placementError);
  }

  // Household pricing reads pricing_tiers through family_tuition_cents, so two
  // or more campers get the camp's family rate without any code. A pricing
  // failure must not undo a saved registration; the office can re-price.
  let billing: {
    invoiceId: string;
    totalDueCents: number;
    uploadToken: string | null;
    camperCount: number;
    /** The invoice's public pay page, which outlives the hour-long upload token. */
    payPath: string | null;
    onlinePayment: boolean;
    checkInstructions: string;
  } | null = null;
  let payment: ConfirmationPayment | null = null;
  try {
    const { invoice } = await priceFamilyInvoice(supabase, {
      campId: definition.camp_id,
      seasonId: created.season_id,
      familyId: created.family_id,
    });
    const pay = await loadPaymentContext(supabase, invoice.id, definition.camp_id);
    const balanceCents = Math.max(0, invoice.total_due_cents - invoice.amount_paid_cents);
    payment = {
      balanceCents,
      onlinePayment: pay.onlinePayment,
      payUrl: pay.payUrl,
      checkInstructions: pay.checkInstructions,
    };
    billing = {
      invoiceId: invoice.id,
      totalDueCents: invoice.total_due_cents,
      camperCount: invoice.camper_count,
      payPath: balanceCents > 0 ? pay.payPath : null,
      onlinePayment: pay.onlinePayment,
      checkInstructions: pay.checkInstructions,
      uploadToken: issueIntakeToken({
        campId: definition.camp_id,
        registrationId: created.registration_ids[0],
        camperId: created.camper_ids[0],
        invoiceId: invoice.id,
      }),
    };
  } catch (pricingError) {
    console.error("Family form intake saved but could not be priced:", pricingError);
  }

  // One private upload link per camper, so the family can send documents
  // without an account. A failure here must not undo a saved registration;
  // the office can still collect documents by hand.
  let uploadLinks: { camperName: string; path: string; url: string }[] = [];
  try {
    const origin = siteOrigin(req);
    const newLinks = await createUploadLinks(supabase, definition.camp_id, created.registration_ids);
    uploadLinks = newLinks.map((l) => ({ camperName: l.camperName, path: uploadLinkPath(l.token), url: uploadLinkUrl(origin, l.token) }));
  } catch (linkError) {
    console.error("Family form intake saved but upload links could not be created:", linkError);
  }

  const family = await receiptFamilyDetails(supabase, definition.camp_id, created.family_id, waitlistedIds, created.registration_ids ?? []);

  await storeFlags(supabase, definition.camp_id, created.submission_id, flags);
  await queueConfirmationMessages(
    supabase,
    definition.camp_id,
    definition.id,
    fields,
    answers,
    uploadLinks,
    payment,
    held.underReview,
    family,
  );
  await noteInviteUse(supabase, inviteId);

  return NextResponse.json({
    ok: true,
    submission_id: created.submission_id,
    registration_ids: created.registration_ids,
    billing,
    upload_links: uploadLinks.map((l) => ({ camper_name: l.camperName, path: l.path })),
    waitlisted_campers: family.waitlistedCampers,
    everyone_waitlisted: family.everyoneWaitlisted,
  });
}
