import type { Metadata } from "next";
import { LinkIcon } from "lucide-react";
import { createAdminClient } from "@/lib/supabase/server";
import { resolveUploadLink } from "@/lib/upload-links";
import { loadFamilyChecklist } from "@/lib/family-documents";
import FamilyDocumentsClient from "./FamilyDocumentsClient";
import CampBrandHeader from "@/components/CampBrandHeader";
import { getCampBrand } from "@/lib/campLookup";

export const dynamic = "force-dynamic";

// The token in the URL is the credential: keep it out of search indexes and
// out of the Referer header of anything this page links to.
export const metadata: Metadata = {
  title: "Upload camp documents",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function FamilyDocumentsPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const db = createAdminClient();
  const claims = await resolveUploadLink(db, token);

  if (!claims) {
    return (
      <>
      <CampBrandHeader brand={null} showSignIn={false} />
      <main className="max-w-2xl mx-auto px-4 py-16 sm:py-24 text-center space-y-5">
        <div className="w-16 h-16 bg-stone-100 text-stone-600 rounded-full flex items-center justify-center mx-auto">
          <LinkIcon className="w-8 h-8" />
        </div>
        <h1 className="font-display font-black text-2xl sm:text-3xl text-stone-900">This upload link isn&apos;t working</h1>
        <p className="text-stone-600">
          It may have been mistyped, replaced or expired. Open the link from your registration email again, or contact
          the camp office for a new one.
        </p>
      </main>
      </>
    );
  }

  const [checklist, brand] = await Promise.all([loadFamilyChecklist(db, claims), getCampBrand(claims.campId)]);
  return (
    <>
    <CampBrandHeader brand={brand} showSignIn={false} />
    <main className="max-w-3xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
      <div className="mb-6">
        <span className="font-mono text-xs font-bold text-forest-800 bg-forest-100 px-3 py-1 rounded-full uppercase">
          {checklist.campName} &bull; Documents
        </span>
        <h1 className="font-display font-black text-3xl sm:text-4xl text-stone-900 mt-3">Documents for {checklist.camperName}</h1>
        <p className="text-stone-600 mt-2">
          Upload each document below as a PDF, JPEG or PNG. The camp office reviews every upload; you&apos;ll see its
          status here. This page is private to your family.
        </p>
      </div>
      <FamilyDocumentsClient token={token} initial={checklist.items} />
    </main>
    </>
  );
}
