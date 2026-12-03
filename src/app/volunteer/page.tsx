import { redirect } from "next/navigation";
import { campUsesPeriodForms, getCampBrand, lookupCampBySlug } from "@/lib/campLookup";
import CampBrandHeader from "@/components/CampBrandHeader";
import { normalizeSlug } from "@/lib/formContracts";
import VolunteerForm from "./VolunteerForm";

export const dynamic = "force-dynamic";

/** Same legacy-link redirect as /register; see the note in src/app/register/page.tsx. */
export default async function VolunteerPage({ searchParams }: { searchParams: Promise<{ camp?: string }> }) {
  const { camp } = await searchParams;
  const slug = normalizeSlug(camp ?? "");
  let campId: string | null = null;
  let campSlug: string | null = null;
  if (slug) {
    const lookup = await lookupCampBySlug(slug);
    if (lookup.status === "found" && (await campUsesPeriodForms(lookup.camp.id))) {
      redirect(`/c/${encodeURIComponent(lookup.camp.slug)}`);
    }
    if (lookup.status === "found") [campId, campSlug] = [lookup.camp.id, lookup.camp.slug];
  }
  return (
    <>
      <CampBrandHeader brand={await getCampBrand(campId)} homeHref={campSlug ? `/c/${encodeURIComponent(campSlug)}` : undefined} />
      <VolunteerForm />
    </>
  );
}
