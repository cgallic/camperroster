"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/**
 * Pages families and volunteers land on from a camp's link. They get the
 * camp's own header (CampBrandHeader, rendered by each page because only the
 * page knows which camp it is) instead of the Camper Roster sales navbar
 * (pricing, "Get Started", competitor pages), which made a camp's own
 * registration page look like an ad.
 */
export const FAMILY_PREFIXES = ["/c", "/register", "/volunteer", "/portal", "/docs", "/pay"];

export function isFamilyPath(pathname: string): boolean {
  return FAMILY_PREFIXES.some((p) => pathname === p || pathname.startsWith(p + "/"));
}

export function FamilyFooter() {
  const pathname = usePathname() ?? "/";
  if (!isFamilyPath(pathname)) return null;
  return (
    <footer className="mt-12 border-t border-stone-200 py-6 text-center text-[11px] text-stone-500">
      Registration by Camper Roster ·{" "}
      <Link href="/privacy" className="underline">Privacy</Link> ·{" "}
      <Link href="/terms" className="underline">Terms</Link>
    </footer>
  );
}
