import Link from "next/link";
import { notFound } from "next/navigation";
import { requireArea } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import StaffHeader from "@/components/StaffHeader";
import PublicFormClient from "@/app/register/[audience]/PublicFormClient";
import CampBrandHeader from "@/components/CampBrandHeader";
import { campBrand } from "@/lib/camp-brand";
import {
  AUDIENCE_LABELS,
  normalizeOptions,
  pickFormVersions,
  type FormAudience,
  type FormField,
} from "@/lib/forms";

export const dynamic = "force-dynamic";

/**
 * What a family will see, for the version being edited (the draft when there
 * is one), whether or not registration is open. Submitting sends nothing.
 */
export default async function FormPreviewPage({
  params,
  searchParams,
}: {
  params: Promise<{ periodId: string }>;
  searchParams: Promise<{ v?: string }>;
}) {
  const { periodId } = await params;
  const { v } = await searchParams;
  const { campId } = await requireArea("admin", `/admin/forms/${periodId}/preview`);
  const supabase = await createClient();

  const { data: period } = await supabase
    .from("registration_periods")
    .select("id, name, audience")
    .eq("id", periodId)
    .eq("camp_id", campId)
    .maybeSingle();
  if (!period) notFound();

  const [{ data: camp }, { data: definitions }] = await Promise.all([
    supabase.from("camps").select("name, logo_url, primary_color").eq("id", campId).maybeSingle(),
    supabase
      .from("form_definitions")
      .select("id, version, title, intro_text, success_text, published_at")
      .eq("camp_id", campId)
      .eq("period_id", periodId)
      .order("version", { ascending: false }),
  ]);

  const { live, draft } = pickFormVersions(definitions ?? []);
  const shown = v === "live" ? live : draft ?? live;
  const audience = period.audience as FormAudience;
  const label = AUDIENCE_LABELS[audience] ?? period.name;

  const fields: FormField[] = shown
    ? (
        (((
          await supabase
            .from("form_fields")
            .select("*")
            .eq("camp_id", campId)
            .eq("form_id", shown.id)
            .order("display_order")
        ).data as FormField[] | null) ?? [])
      ).map((f) => ({ ...f, options: normalizeOptions(f.options) }))
    : [];

  return (
    <>
      <StaffHeader />
      <div className="border-b border-sun-100 bg-sun-50">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
          <span className="font-semibold text-stone-800">
            {shown
              ? `Preview of version ${shown.version}${shown.published_at ? " (live)" : " (draft, not live yet)"}. Nothing you enter is sent.`
              : "This form has no saved version yet."}
          </span>
          <span className="flex gap-3">
            {draft && live && v !== "live" && (
              <Link href={`/admin/forms/${periodId}/preview?v=live`} className="font-semibold text-forest-700 underline">
                See the live version
              </Link>
            )}
            <Link href={`/admin/forms/${periodId}`} className="font-semibold text-forest-700 underline">
              Back to editing
            </Link>
          </span>
        </div>
      </div>
      {shown && <CampBrandHeader brand={camp ? campBrand(camp) : null} />}
      {shown && (
        <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
          <div className="mb-6">
            <span className="rounded-full bg-forest-100 px-3 py-1 font-mono text-xs font-bold uppercase text-forest-800">
              {camp?.name ?? "Camp"} &bull; {label}
            </span>
            <h1 className="mt-3 font-display text-3xl font-black text-stone-900 sm:text-4xl">{shown.title}</h1>
            {shown.intro_text && <p className="mt-2 whitespace-pre-line text-stone-600">{shown.intro_text}</p>}
          </div>
          <PublicFormClient
            formId={shown.id}
            audience={audience}
            token={null}
            fields={fields}
            successText={shown.success_text}
            preview
          />
        </main>
      )}
    </>
  );
}
