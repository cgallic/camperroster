import { getCurrentCamp, isSetupIncompleteError, listMyCamps } from "@/lib/auth";
import type { Role } from "@/lib/auth";
import { redirect } from "next/navigation";
import CampSwitcher from "./CampSwitcher";
import { createClient } from "@/lib/supabase/server";
import { navigationForRole } from "@/lib/staff-navigation";
import { readCampFeatures } from "@/lib/camp-features";
import SignOutButton from "./SignOutButton";
import Link from "next/link";
import { CircleHelp, KeyRound } from "lucide-react";
import { isDemoEmail } from "@/lib/demo/constants";
import StaffNavigation from "./StaffNavigation";
import StaffIdentify from "./analytics/StaffIdentify";
import FeedbackButton from "./FeedbackButton";

/**
 * Shared strip on every guarded staff page: who is signed in, what role they
 * hold in this camp, and a way out.
 */
export default async function StaffHeader() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  let current, camps;
  try {
    [current, camps] = await Promise.all([getCurrentCamp(), listMyCamps()]);
  } catch (err) {
    if (isSetupIncompleteError(err)) redirect("/setup-incomplete");
    throw err;
  }
  const membership = current ? { campId: current.campId, role: current.role as Role } : null;

  // Before the features column exists this query errors and everything stays on.
  const { data: campRow } = membership
    ? // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await (supabase as any).from("camps").select("features").eq("id", membership.campId).maybeSingle()
    : { data: null };
  const navigation = membership ? navigationForRole(membership.role, readCampFeatures(campRow?.features)) : [];

  return (
    <header className="sticky top-0 z-40 border-b border-stone-200 bg-white/95 shadow-[0_1px_0_rgba(28,59,47,0.04)] backdrop-blur-md">
      <StaffIdentify userId={user.id} campId={membership?.campId ?? null} role={membership?.role ?? null} isDemo={isDemoEmail(user.email)} />
      {isDemoEmail(user.email) && (
        <div className="bg-amber-100 px-4 py-2 text-center text-xs font-bold text-amber-950 sm:text-sm">
          You&apos;re exploring a demo camp with made-up campers. Look around freely; changes are switched off.{" "}
          <Link href="/start" className="underline underline-offset-2">Create your own camp ($0 setup) →</Link>
        </div>
      )}
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="flex items-center justify-between gap-3 border-b border-stone-100 py-2">
          <div className="flex min-w-0 items-center gap-2 overflow-hidden">
            <span className="hidden font-display text-sm font-black tracking-tight text-forest-950 sm:inline">CamperRoster</span>
            {current && (
              <>
                <span className="hidden h-4 w-px bg-stone-200 sm:block" aria-hidden="true" />
                <CampSwitcher
                  current={{ campId: current.campId, campName: current.campName, role: current.role }}
                  camps={camps.map((c) => ({ campId: c.campId, campName: c.campName, role: c.role }))}
                />
              </>
            )}
            <span className="hidden h-4 w-px bg-stone-200 sm:block" aria-hidden="true" />
            <span className="hidden max-w-64 truncate text-xs font-semibold text-stone-500 sm:block">{user.email}</span>
            {membership && (
              <span className="hidden shrink-0 rounded-full border border-forest-100 bg-forest-50 px-2.5 py-1 font-mono text-[10px] font-bold uppercase text-forest-800 sm:inline">
                {membership.role.replace("_", " ")}
              </span>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            {membership && (
              <Link
                href="/admin/help"
                aria-label="Help"
                className="flex items-center gap-1.5 rounded-xl px-2 py-1.5 text-xs font-bold text-stone-700 hover:bg-stone-50 sm:px-3"
              >
                <CircleHelp className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Help</span>
              </Link>
            )}
            {membership && !isDemoEmail(user.email) && <FeedbackButton />}
            {!isDemoEmail(user.email) && (
              <Link
                href="/reset-password"
                aria-label="Change password"
                className="flex items-center gap-1.5 rounded-xl px-2 py-1.5 text-xs font-bold text-stone-700 hover:bg-stone-50 sm:px-3"
              >
                <KeyRound className="h-3.5 w-3.5 sm:hidden" aria-hidden="true" />
                <span className="hidden sm:inline">Change password</span>
              </Link>
            )}
            <SignOutButton />
          </div>
        </div>
        {navigation.length > 0 && <StaffNavigation items={navigation} />}
      </div>
    </header>
  );
}
