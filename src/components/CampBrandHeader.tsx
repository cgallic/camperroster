import Link from "next/link";
import { Trees } from "lucide-react";
import type { CampBrand } from "@/lib/camp-brand";

/**
 * The bar at the top of every page a family or volunteer opens from a camp's
 * link: the camp's logo, name and brand colour (from Camp settings). With no
 * camp known yet (a mistyped link, a parent with several camps) it shows the
 * plain "Camp registration" bar instead. The Camper Roster sales navbar is
 * never shown on these pages; FamilyFooter carries the small credit line.
 */
export default function CampBrandHeader({
  brand,
  homeHref,
  showSignIn = true,
}: {
  brand: CampBrand | null;
  /** Where the camp name links to, usually /c/<slug>. */
  homeHref?: string;
  showSignIn?: boolean;
}) {
  if (!brand) {
    return (
      <header className="border-b border-stone-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
          <span className="flex items-center gap-2 text-sm font-bold text-forest-900">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-forest-900 text-emerald-300">
              <Trees className="h-4 w-4" />
            </span>
            Camp registration
          </span>
          {showSignIn && (
            <Link href="/portal" className="text-xs font-semibold text-forest-700 underline">
              Parent sign in
            </Link>
          )}
        </div>
      </header>
    );
  }

  const identity = (
    <>
      {brand.logoUrl ? (
        // A camp's own https logo; next/image would need every camp's host allow-listed.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={brand.logoUrl}
          alt=""
          className="h-10 w-10 shrink-0 rounded-lg bg-white object-contain p-0.5 sm:h-12 sm:w-12"
        />
      ) : (
        <span
          aria-hidden="true"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg font-display text-lg font-black sm:h-12 sm:w-12"
          style={{ backgroundColor: brand.onColor, color: brand.color }}
        >
          {brand.name.charAt(0).toUpperCase()}
        </span>
      )}
      <span className="min-w-0 truncate font-display text-base font-black tracking-tight sm:text-lg">{brand.name}</span>
    </>
  );

  return (
    <header style={{ backgroundColor: brand.color, color: brand.onColor }}>
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
        {homeHref ? (
          <Link href={homeHref} className="flex min-w-0 items-center gap-3">
            {identity}
          </Link>
        ) : (
          <span className="flex min-w-0 items-center gap-3">{identity}</span>
        )}
        {showSignIn && (
          <Link href="/portal" className="shrink-0 text-xs font-semibold underline underline-offset-2">
            Parent sign in
          </Link>
        )}
      </div>
    </header>
  );
}
