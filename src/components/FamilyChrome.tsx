"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Trees } from "lucide-react";

/**
 * Pages families and volunteers land on from a camp's link. They get a quiet
 * bar instead of the Camper Roster sales navbar (pricing, "Get Started",
 * competitor pages), which made a camp's own registration page look like an ad.
 */
export const FAMILY_PREFIXES = ["/c", "/register", "/volunteer", "/portal"];

export function isFamilyPath(pathname: string): boolean {
  return FAMILY_PREFIXES.some((p) => pathname === p || pathname.startsWith(p + "/"));
}

export function FamilyHeader() {
  const pathname = usePathname() ?? "/";
  if (!isFamilyPath(pathname)) return null;
  return (
    <header className="border-b border-stone-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
        <span className="flex items-center gap-2 text-sm font-bold text-forest-900">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-forest-900 text-emerald-300">
            <Trees className="h-4 w-4" />
          </span>
          Camp registration
        </span>
        {!pathname.startsWith("/portal") && (
          <Link href="/portal" className="text-xs font-semibold text-forest-700 underline">
            Parent sign in
          </Link>
        )}
      </div>
    </header>
  );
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
