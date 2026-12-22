import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarX } from "lucide-react";
import { createAdminClient } from "@/lib/supabase/server";
import {
  AUDIENCE_LABELS,
  FORM_AUDIENCES,
  canViewPeriod,
  normalizeOptions,
  type FormAudience,
  type FormField,
  type RegistrationPeriod,
} from "@/lib/forms";
import PublicFormClient from "./PublicFormClient";
import { getCampBrand, lookupCampBySlug } from "@/lib/campLookup";
import CampBrandHeader from "@/components/CampBrandHeader";
import { normalizeSlug } from "@/lib/formContracts";
import { loadPeriodAccess } from "@/lib/registration-invites";
import { cookies } from "next/headers";
import {
  RETURNING_SESSION_COOKIE,
  buildReturningPrefill,
  countFilled,
  verifyReturningSession,
} from "@/lib/returning-prefill";
import { loadFamilyOnFile } from "@/lib/returning-prefill-server";
import type { FormAnswers } from "@/lib/forms";
import ReturningFamilyPanel from "./ReturningFamilyPanel";

export const dynamic = "force-dynamic";

export default async function PublicRegistrationFormPage({
  params,
  searchParams,
}: {
  params: Promise<{ audience: string }>;
  searchParams: Promise<{ token?: string; camp?: string; link?: string }>;
}) {
  const { audience } = await params;
  const { token, camp: rawCamp, link } = await searchParams;
  if (!FORM_AUDIENCES.includes(audience as FormAudience)) notFound();

  const campSlug = normalizeSlug(rawCamp ?? "");
  const campLookup = await lookupCampBySlug(campSlug);
  if (campLookup.status !== "found") {
    return (
      <>
        <CampBrandHeader brand={null} />
        <ClosedNotice name="Registration" noCamp />
      </>
    );
  }

  const header = (
    <CampBrandHeader
      brand={await getCampBrand(campLookup.camp.id)}
      homeHref={`/c/${encodeURIComponent(campLookup.camp.slug)}`}
    />
  );

  // Public intake has no session, so RLS has no user to evaluate; the service
  // client reads the published form and the window is enforced here.
  const supabase = createAdminClient();

  const { data: season } = await supabase
    .from("seasons")
    .select("id")
    .eq("camp_id", campLookup.camp.id)
    .eq("is_active", true)
    .limit(1)
    .maybeSingle();

  const { data: periodRow } = season
    ? await supabase
        .from("registration_periods")
        .select("*")
        .eq("camp_id", campLookup.camp.id)
        .eq("season_id", season.id)
        .eq("audience", audience)
        .maybeSingle()
    : { data: null };

  const period = periodRow as RegistrationPeriod | null;
  const label = AUDIENCE_LABELS[audience as FormAudience];

  const access = period
    ? await loadPeriodAccess(supabase, campLookup.camp.id, period.id, token)
    : { campOpen: true, inviteId: null };

  if (!period || !canViewPeriod(period, token ?? null, new Date(), { campOpen: access.campOpen, invited: Boolean(access.inviteId) })) {
    // A public period that hasn't opened yet tells the family when to come back.
    const opensAt =
      period && access.campOpen && period.visibility === "public" && period.opens_at && new Date(period.opens_at) > new Date()
        ? period.opens_at
        : null;
    return (
      <>
        {header}
        <ClosedNotice label={label} name={period?.name ?? label} opensAt={opensAt} campSlug={campLookup.camp.slug} />
      </>
    );
  }

  const { data: definition } = await supabase
    .from("form_definitions")
    .select("id, title, intro_text, success_text, version")
    .eq("camp_id", campLookup.camp.id)
    .eq("period_id", period.id)
    .not("published_at", "is", null)
    .maybeSingle();

  if (!definition) {
    return (
      <>
        {header}
        <ClosedNotice label={label} name={period.name} noForm campSlug={campLookup.camp.slug} />
      </>
    );
  }

  const { data: fieldRows } = await supabase
    .from("form_fields")
    .select("*")
    .eq("camp_id", campLookup.camp.id)
    .eq("form_id", definition.id)
    .order("display_order");

  const fields = ((fieldRows as FormField[] | null) ?? []).map((f) => ({
    ...f,
    options: normalizeOptions(f.options),
  }));

  // A returning parent who opened their emailed link starts from last year's
  // answers. The signed session names this camp and household; nothing on file
  // is read without it.
  let prefill: FormAnswers | null = null;
  let welcomeName: string | null = null;
  if (audience === "returning_family") {
    const claims = verifyReturningSession((await cookies()).get(RETURNING_SESSION_COOKIE)?.value);
    if (claims && claims.campId === campLookup.camp.id) {
      const onFile = await loadFamilyOnFile(supabase, claims);
      if (onFile) {
        const answers = buildReturningPrefill(fields, onFile);
        if (countFilled(answers) > 0) {
          prefill = answers;
          welcomeName = onFile.guardian.first_name;
        }
      }
    }
  }

  return (
    <>
    {header}
    <main className="max-w-3xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
      <div className="mb-6">
        <span className="font-mono text-xs font-bold text-forest-800 bg-forest-100 px-3 py-1 rounded-full uppercase">
          {campLookup.camp.name} &bull; {label}
        </span>
        <h1 className="font-display font-black text-3xl sm:text-4xl text-stone-900 mt-3">{definition.title}</h1>
        {/* Intake matches a returning household by parent email (and each child
            by name and birth date). Nothing on file is shown until the parent opens the emailed link.
            It sits above the camp's intro, which can run a whole phone screen. */}
        {audience === "returning_family" && (
          <ReturningFamilyPanel
            campSlug={campLookup.camp.slug}
            invite={token ?? null}
            filled={prefill ? countFilled(prefill) : 0}
            firstName={welcomeName}
            linkExpired={link === "expired"}
          />
        )}
        {definition.intro_text && <p className="text-stone-600 mt-2 whitespace-pre-line [overflow-wrap:anywhere]">{definition.intro_text}</p>}
      </div>

      <PublicFormClient
        formId={definition.id}
        audience={audience as FormAudience}
        token={token ?? null}
        fields={fields}
        successText={definition.success_text}
        campId={campLookup.camp.id}
        formVersion={definition.version}
        campSlug={campLookup.camp.slug}
        prefill={prefill}
      />
    </main>
    </>
  );
}

function ClosedNotice({
  label,
  name,
  noForm,
  noCamp,
  opensAt,
  campSlug,
}: {
  label?: string;
  name: string;
  noForm?: boolean;
  noCamp?: boolean;
  opensAt?: string | null;
  campSlug?: string;
}) {
  return (
    <main className="max-w-2xl mx-auto px-4 py-16 sm:py-24 text-center space-y-5">
      <div className="w-16 h-16 bg-stone-100 text-stone-600 rounded-full flex items-center justify-center mx-auto">
        <CalendarX className="w-8 h-8" />
      </div>
      <h1 className="font-display font-black text-2xl sm:text-3xl text-stone-900">
        {noCamp ? "Open your camp's registration link" : noForm ? `${name} registration is not ready yet` : `${label ?? name} registration is closed`}
      </h1>
      <p className="text-stone-600">
        {noCamp
          ? "This form was opened without a valid camp. Return to the link your camp sent you so your submission reaches the right office."
          : noForm
          ? "The camp office is still putting this year's questions together. Please check back soon."
          : opensAt
          ? `This form opens ${formatOpensAt(opensAt)}. Please come back then.`
          : "This form is not accepting responses right now. If the camp office sent you a private link, open that link instead."}
      </p>
      <Link
        href={campSlug ? `/c/${encodeURIComponent(campSlug)}` : "/"}
        className="inline-block px-5 py-2.5 rounded-full bg-forest-800 text-white font-bold text-sm hover:bg-forest-900"
      >
        {campSlug ? "Back to camp page" : "Back to home"}
      </Link>
    </main>
  );
}

/** Same wording as the camp page; camps have no timezone setting yet. */
function formatOpensAt(iso: string): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "America/New_York",
    timeZoneName: "short",
  }).format(new Date(iso));
}
