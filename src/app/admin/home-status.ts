/* eslint-disable @typescript-eslint/no-explicit-any */

import type { SupabaseClient } from "@supabase/supabase-js";
import type { RegistrationPeriod } from "@/lib/forms";
import { CURRENT_VOLUNTEER_FILTER } from "@/lib/intake";
import { campRegistrationOpen } from "@/lib/registration-invites";
import {
  PENDING_VOLUNTEER_FILTER,
  UNREVIEWED_REGISTRATION_STATUSES,
  audienceLabel,
  buildActionItems,
  buildSetupChecklist,
  periodStatus,
  pickVersions,
  publicFormPath,
  type ActionItem,
  type PeriodStatus,
  type SetupItem,
  type TierRow,
} from "@/lib/setup-status";
import { tuitionPaymentsEnabled } from "@/lib/stripe";

/**
 * The reads behind Director Home's status panels and Current Intake's form
 * strip. Every query is scoped to the active camp: a user can belong to
 * several, and RLS alone would return them all. A table or column that is not
 * there yet (or that this role cannot read) comes back as "nothing", never a
 * crash, so a half-migrated camp still gets a page.
 */

type Db = SupabaseClient<any>;
type Result<T> = { data: T | null; error: unknown; count?: number | null };

async function safe<T>(query: PromiseLike<Result<T>>): Promise<Result<T> | null> {
  try {
    const result = await query;
    return result.error ? null : result;
  } catch {
    return null;
  }
}

async function safeCount(query: PromiseLike<Result<unknown>>): Promise<number | null> {
  const result = await safe(query);
  return result ? (result.count ?? 0) : null;
}

export type FormStatusRow = {
  periodId: string;
  audience: string;
  name: string;
  status: PeriodStatus;
  liveVersion: number | null;
  draftVersion: number | null;
  closesAt: string | null;
  submissions: number;
  lastSubmittedAt: string | null;
  publicPath: string | null;
  builderPath: string;
};

export type FormStatus = {
  campOpen: boolean;
  season: { id: string; name: string; year: number } | null;
  rows: FormStatusRow[];
};

/** Camp switch plus one row per registration period of the active season. */
export async function loadFormStatus(db: Db, campId: string, now: Date = new Date()): Promise<FormStatus> {
  const [campOpen, campRes, seasonRes] = await Promise.all([
    campRegistrationOpen(db, campId),
    safe<{ slug: string | null }>(db.from("camps").select("slug").eq("id", campId).maybeSingle()),
    safe<{ id: string; name: string; year: number }>(
      db
        .from("seasons")
        .select("id, name, year")
        .eq("camp_id", campId)
        .eq("is_active", true)
        .order("year", { ascending: false })
        .limit(1)
        .maybeSingle(),
    ),
  ]);
  const season = seasonRes?.data ?? null;
  const slug = campRes?.data?.slug ?? null;
  if (!season) return { campOpen, season: null, rows: [] };

  const periods =
    ((
      await safe<RegistrationPeriod[]>(
        db.from("registration_periods").select("*").eq("camp_id", campId).eq("season_id", season.id).order("audience"),
      )
    )?.data as RegistrationPeriod[] | null) ?? [];
  if (periods.length === 0) return { campOpen, season, rows: [] };

  const defs =
    ((
      await safe<{ id: string; period_id: string; version: number; published_at: string | null }[]>(
        db
          .from("form_definitions")
          .select("id, period_id, version, published_at")
          .eq("camp_id", campId)
          .in(
            "period_id",
            periods.map((p) => p.id),
          ),
      )
    )?.data ?? []) as { id: string; period_id: string; version: number; published_at: string | null }[];

  // Every submission (family, volunteer or standalone) writes a form_submissions
  // row against the form version it came through, so counting by form id
  // covers them all.
  const rows = await Promise.all(
    periods.map(async (period): Promise<FormStatusRow> => {
      const forms = defs.filter((d) => d.period_id === period.id);
      const { live, draft } = pickVersions(forms);
      const formIds = forms.map((d) => d.id);
      const [submissions, latest] = formIds.length
        ? await Promise.all([
            safeCount(
              db.from("form_submissions").select("id", { count: "exact", head: true }).eq("camp_id", campId).in("form_id", formIds),
            ),
            safe<{ submitted_at: string | null; created_at: string | null }>(
              db
                .from("form_submissions")
                .select("submitted_at, created_at")
                .eq("camp_id", campId)
                .in("form_id", formIds)
                .order("created_at", { ascending: false })
                .limit(1)
                .maybeSingle(),
            ),
          ])
        : [0, null];
      return {
        periodId: period.id,
        audience: period.audience,
        name: period.name || audienceLabel(period.audience),
        status: periodStatus({ campOpen, period, hasPublishedForm: Boolean(live), now }),
        liveVersion: live?.version ?? null,
        draftVersion: draft?.version ?? null,
        closesAt: period.closes_at,
        submissions: submissions ?? 0,
        lastSubmittedAt: latest?.data?.submitted_at ?? latest?.data?.created_at ?? null,
        publicPath: publicFormPath(period.audience, slug, period),
        builderPath: `/admin/forms/${period.id}`,
      };
    }),
  );

  return { campOpen, season, rows };
}

/** Counts behind "Needs your action". Directors also see staff invites. */
export async function loadActionItems(db: Db, campId: string, forms: FormStatus, isDirector: boolean): Promise<ActionItem[]> {
  const nowIso = new Date().toISOString();
  const [registrations, volunteers, documents, mail, invitations, waitlist, flagged, held] = await Promise.all([
    safeCount(
      db
        .from("registrations")
        .select("id", { count: "exact", head: true })
        .eq("camp_id", campId)
        .in("status", [...UNREVIEWED_REGISTRATION_STATUSES]),
    ),
    safeCount(
      db
        .from("staff_applications")
        .select("id", { count: "exact", head: true })
        .eq("camp_id", campId)
        .or(CURRENT_VOLUNTEER_FILTER)
        .or(PENDING_VOLUNTEER_FILTER),
    ),
    safeCount(
      db.from("document_records").select("id", { count: "exact", head: true }).eq("camp_id", campId).eq("status", "submitted"),
    ),
    safeCount(
      db.from("outgoing_messages").select("id", { count: "exact", head: true }).eq("camp_id", campId).eq("status", "awaiting_review"),
    ),
    isDirector
      ? safeCount(
          db
            .from("staff_invitations")
            .select("id", { count: "exact", head: true })
            .eq("camp_id", campId)
            .eq("status", "pending")
            .gt("expires_at", nowIso),
        )
      : Promise.resolve(0),
    safeCount(
      db.from("waitlist_entries").select("id", { count: "exact", head: true }).eq("camp_id", campId).eq("status", "waiting"),
    ),
    // Submissions with answers the director marked "Flag for review" (one per
    // family or volunteer), until someone marks them reviewed.
    safeCount(
      db
        .from("form_submissions")
        .select("id", { count: "exact", head: true })
        .eq("camp_id", campId)
        .is("flags_reviewed_at", null)
        .neq("flags", "[]"),
    ),
    // Campers held for flagged answers, until someone accepts them or not.
    safeCount(
      db
        .from("registrations")
        .select("id", { count: "exact", head: true })
        .eq("camp_id", campId)
        .eq("review_status", "needs_review"),
    ),
  ]);

  const drafts = forms.rows.filter((r) => r.draftVersion !== null);
  return buildActionItems(
    { held, flagged, registrations, volunteers, documents, mail, drafts: drafts.length, invitations, waitlist },
    { drafts: drafts.length === 1 ? drafts[0].builderPath : "/admin/forms" },
  );
}

/** The setup checklist, from what the camp has actually entered. */
export async function loadSetupChecklist(db: Db, campId: string, forms: FormStatus): Promise<SetupItem[]> {
  const seasonId = forms.season?.id ?? null;
  const nowIso = new Date().toISOString();
  const [campRes, tiersRes, cabinCount, membersRes, pendingInvites, meetingCount] = await Promise.all([
    safe<Record<string, string | null>>(
      db.from("camps").select("name, location, director_name, director_email, director_phone").eq("id", campId).maybeSingle(),
    ),
    seasonId
      ? safe<TierRow[]>(
          db.from("pricing_tiers").select("camper_count, early_cents, regular_cents").eq("camp_id", campId).eq("season_id", seasonId),
        )
      : Promise.resolve({ data: [] as TierRow[], error: null }),
    safeCount(db.from("cabins").select("id", { count: "exact", head: true }).eq("camp_id", campId)),
    safe<{ role: string }[]>(db.from("camp_members").select("role").eq("camp_id", campId)),
    safeCount(
      db
        .from("staff_invitations")
        .select("id", { count: "exact", head: true })
        .eq("camp_id", campId)
        .eq("status", "pending")
        .neq("role", "director")
        .gt("expires_at", nowIso),
    ),
    seasonId
      ? safeCount(db.from("staff_meetings").select("id", { count: "exact", head: true }).eq("camp_id", campId).eq("season_id", seasonId))
      : safeCount(db.from("staff_meetings").select("id", { count: "exact", head: true }).eq("camp_id", campId)),
  ]);

  const members = membersRes?.data ?? null;
  return buildSetupChecklist({
    camp: campRes?.data ?? null,
    hasActiveSeason: Boolean(forms.season),
    publishedAudiences: forms.rows.filter((r) => r.liveVersion !== null).map((r) => r.audience),
    registrationOpen: forms.campOpen,
    tiers: tiersRes ? (tiersRes.data ?? []) : null,
    cabinCount,
    onlinePayments: tuitionPaymentsEnabled(),
    nonDirectorMembers: members ? members.filter((m) => m.role !== "director").length : null,
    pendingStaffInvites: pendingInvites,
    meetingCount,
  });
}
