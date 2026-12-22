/* eslint-disable @typescript-eslint/no-explicit-any */

/**
 * "Copy to next year": builds next summer from this one in one step, so a
 * director never rebuilds forms, weeks, cabins and prices by hand.
 *
 * Copied into a NEW, INACTIVE season (so nothing families see changes until
 * the director makes it active):
 *   - the season's deadlines, one year later
 *   - every registration window, one year later, with a fresh private link
 *   - each window's form (the live version, else the newest draft) with every
 *     question, conditional rule and flag; the live version stays live so the
 *     new season works the moment it is made active
 *   - family prices (same amounts; the director raises them if they changed)
 *   - volunteer meetings, one year later
 *   - every week (session) dated in the source year, one year later and
 *     switched off, with its cabins (empty: no campers or staff carried over)
 *
 * Never copied: families, registrations, placements, payments, documents,
 * submissions. Those belong to the year they happened in.
 */

const YEAR_RE = /\b(19|20)\d{2}\b/g;

/** "Summer 2027 • July 11–17" -> "Summer 2028 • July 11–17". Only the source year moves. */
export function bumpYearInText(text: string, fromYear: number, toYear: number): string {
  return text.replace(YEAR_RE, (y) => (Number(y) === fromYear ? String(toYear) : y));
}

/** Same calendar date, `years` later. Feb 29 becomes Feb 28 in a non-leap year. */
export function shiftDate(isoDate: string, years: number): string {
  const [y, m, d] = isoDate.slice(0, 10).split("-").map(Number);
  const ty = y + years;
  const lastDay = new Date(Date.UTC(ty, m, 0)).getUTCDate();
  return `${ty}-${String(m).padStart(2, "0")}-${String(Math.min(d, lastDay)).padStart(2, "0")}${isoDate.slice(10)}`;
}

/** A timestamp a year later, at the same wall-clock instant in UTC. Null stays null. */
export function shiftTimestamp(iso: string | null, years: number): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  const shifted = shiftDate(date.toISOString(), years);
  return new Date(shifted).toISOString();
}

/** The version to carry forward: the live one, else the newest draft. */
export function pickFormToCopy<T extends { version: number; published_at: string | null }>(defs: readonly T[]): T | null {
  const sorted = [...defs].sort((a, b) => b.version - a.version);
  return sorted.find((d) => d.published_at) ?? sorted[0] ?? null;
}

function newAccessToken(): string {
  const bytes = new Uint8Array(24);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

const FIELD_COPY_COLUMNS = [
  "field_key",
  "label",
  "help_text",
  "field_type",
  "required",
  "options",
  "visible_when",
  "section",
  "display_order",
  "repeat_count_field",
  "flag_when",
  "flag_label",
] as const;

export type SeasonCopyResult =
  | { ok: false; message: string }
  | {
      ok: true;
      seasonId: string;
      name: string;
      counts: { forms: number; questions: number; sessions: number; cabins: number; prices: number; meetings: number };
    };

function fail(message: string): never {
  throw new Error(message);
}

export async function copySeasonToNextYear(db: any, campId: string, sourceSeasonId: string): Promise<SeasonCopyResult> {
  const { data: source, error: sourceError } = await db
    .from("seasons")
    .select("id, year, name, forms_due_on, early_rate_ends_on")
    .eq("id", sourceSeasonId)
    .eq("camp_id", campId)
    .maybeSingle();
  if (sourceError) return { ok: false, message: sourceError.message };
  if (!source) return { ok: false, message: "That season was not found." };

  const fromYear = source.year as number;
  const toYear = fromYear + 1;
  const { data: clash } = await db.from("seasons").select("id, name").eq("camp_id", campId).eq("year", toYear).maybeSingle();
  if (clash) return { ok: false, message: `${clash.name} already exists. Edit it, or remove it first if you want a fresh copy.` };

  let newSeasonId: string | null = null;
  const newSessionIds: string[] = [];
  const counts = { forms: 0, questions: 0, sessions: 0, cabins: 0, prices: 0, meetings: 0 };
  const name = bumpYearInText(source.name, fromYear, toYear) === source.name ? `${source.name} (${toYear})` : bumpYearInText(source.name, fromYear, toYear);

  try {
    const { data: season, error } = await db
      .from("seasons")
      .insert({
        camp_id: campId,
        year: toYear,
        name,
        forms_due_on: shiftDate(source.forms_due_on, 1),
        early_rate_ends_on: shiftDate(source.early_rate_ends_on, 1),
        is_active: false,
      })
      .select("id")
      .single();
    if (error) fail(error.message);
    newSeasonId = season.id as string;

    // Registration windows and their forms -----------------------------------------
    const { data: periods, error: periodsError } = await db
      .from("registration_periods")
      .select("id, audience, name, opens_at, closes_at, visibility, access_token")
      .eq("camp_id", campId)
      .eq("season_id", source.id);
    if (periodsError) fail(periodsError.message);

    for (const period of periods ?? []) {
      const { data: newPeriod, error: periodError } = await db
        .from("registration_periods")
        .insert({
          camp_id: campId,
          season_id: newSeasonId,
          audience: period.audience,
          name: bumpYearInText(period.name, fromYear, toYear),
          opens_at: shiftTimestamp(period.opens_at, 1),
          closes_at: shiftTimestamp(period.closes_at, 1),
          visibility: period.visibility,
          // Last year's private link must not open next year's form.
          access_token: period.access_token ? newAccessToken() : null,
        })
        .select("id")
        .single();
      if (periodError) fail(periodError.message);

      const { data: defs, error: defsError } = await db
        .from("form_definitions")
        .select("id, version, title, intro_text, success_text, published_at")
        .eq("camp_id", campId)
        .eq("period_id", period.id);
      if (defsError) fail(defsError.message);
      const def = pickFormToCopy((defs ?? []) as { id: string; version: number; title: string; intro_text: string | null; success_text: string | null; published_at: string | null }[]);
      if (!def) continue;

      const { data: newDef, error: defError } = await db
        .from("form_definitions")
        .insert({
          camp_id: campId,
          period_id: newPeriod.id,
          version: 1,
          title: bumpYearInText(def.title, fromYear, toYear),
          intro_text: def.intro_text,
          success_text: def.success_text,
          published_at: def.published_at ? new Date().toISOString() : null,
        })
        .select("id")
        .single();
      if (defError) fail(defError.message);
      counts.forms += 1;

      const { data: fields, error: fieldsError } = await db.from("form_fields").select("*").eq("camp_id", campId).eq("form_id", def.id);
      if (fieldsError) fail(fieldsError.message);
      if (fields?.length) {
        const rows = (fields as Record<string, unknown>[]).map((f) => {
          const row: Record<string, unknown> = { camp_id: campId, form_id: newDef.id };
          for (const col of FIELD_COPY_COLUMNS) if (col in f) row[col] = f[col];
          return row;
        });
        const { error: insertError } = await db.from("form_fields").insert(rows);
        if (insertError) fail(insertError.message);
        counts.questions += rows.length;
      }
    }

    // Prices ------------------------------------------------------------------------
    const { data: tiers, error: tiersError } = await db
      .from("pricing_tiers")
      .select("camper_count, early_cents, regular_cents")
      .eq("camp_id", campId)
      .eq("season_id", source.id);
    if (tiersError) fail(tiersError.message);
    if (tiers?.length) {
      const { error: tierInsertError } = await db
        .from("pricing_tiers")
        .insert((tiers as Record<string, unknown>[]).map((t) => ({ ...t, camp_id: campId, season_id: newSeasonId })));
      if (tierInsertError) fail(tierInsertError.message);
      counts.prices = tiers.length;
    }

    // Volunteer meetings ------------------------------------------------------------
    const { data: meetings, error: meetingsError } = await db
      .from("staff_meetings")
      .select("name, held_on")
      .eq("camp_id", campId)
      .eq("season_id", source.id);
    if (meetingsError) fail(meetingsError.message);
    if (meetings?.length) {
      const { error: meetingInsertError } = await db.from("staff_meetings").insert(
        (meetings as { name: string; held_on: string | null }[]).map((m) => ({
          camp_id: campId,
          season_id: newSeasonId,
          name: bumpYearInText(m.name, fromYear, toYear),
          held_on: m.held_on ? shiftDate(m.held_on, 1) : null,
        })),
      );
      if (meetingInsertError) fail(meetingInsertError.message);
      counts.meetings = meetings.length;
    }

    // Weeks and their cabins ----------------------------------------------------------
    // Weeks are not tied to a season in the database; the ones dated in the
    // source year are that season's.
    const { data: sessions, error: sessionsError } = await db
      .from("camp_sessions")
      .select("id, name, start_date, end_date, min_grade, max_grade, capacity, price_cents, deposit_cents")
      .eq("camp_id", campId)
      .gte("start_date", `${fromYear}-01-01`)
      .lte("start_date", `${fromYear}-12-31`);
    if (sessionsError) fail(sessionsError.message);

    for (const s of sessions ?? []) {
      const { data: newSession, error: sessionError } = await db
        .from("camp_sessions")
        .insert({
          camp_id: campId,
          organization_id: null,
          name: bumpYearInText(s.name, fromYear, toYear),
          start_date: shiftDate(s.start_date, 1),
          end_date: shiftDate(s.end_date, 1),
          min_grade: s.min_grade,
          max_grade: s.max_grade,
          capacity: s.capacity,
          price_cents: s.price_cents,
          deposit_cents: s.deposit_cents,
          // Off until the new season is made active, so this year's families
          // keep registering into this year's week.
          is_active: false,
        })
        .select("id")
        .single();
      if (sessionError) fail(sessionError.message);
      newSessionIds.push(newSession.id);
      counts.sessions += 1;

      const { data: cabins, error: cabinsError } = await db
        .from("cabins")
        .select("name, gender, min_grade, max_grade, capacity, is_open, sort_order")
        .eq("camp_id", campId)
        .eq("session_id", s.id);
      if (cabinsError) fail(cabinsError.message);
      if (cabins?.length) {
        const { error: cabinInsertError } = await db
          .from("cabins")
          .insert((cabins as Record<string, unknown>[]).map((c) => ({ ...c, camp_id: campId, session_id: newSession.id })));
        if (cabinInsertError) fail(cabinInsertError.message);
        counts.cabins += cabins.length;
      }
    }
  } catch (err) {
    // Undo: the season cascades to its windows, forms, questions and prices;
    // meetings only lose their season, so they go explicitly; weeks cascade to cabins.
    if (newSeasonId) {
      await db.from("staff_meetings").delete().eq("camp_id", campId).eq("season_id", newSeasonId);
      await db.from("seasons").delete().eq("id", newSeasonId).eq("camp_id", campId);
    }
    if (newSessionIds.length) await db.from("camp_sessions").delete().eq("camp_id", campId).in("id", newSessionIds);
    return { ok: false, message: `Nothing was copied: ${(err as Error).message}` };
  }

  return { ok: true, seasonId: newSeasonId!, name, counts };
}

/**
 * Making a season active also switches its weeks: weeks dated in that season's
 * year go on (only when all of them are off, so a week the director closed on
 * purpose stays closed) and weeks from other years go off. When the season has
 * no weeks of its own yet, nothing changes, so a camp whose weeks are dated
 * oddly keeps taking registrations.
 */
export async function syncSessionsToSeason(db: any, campId: string, year: number): Promise<{ switched: boolean; error?: string }> {
  const { data: own, error } = await db
    .from("camp_sessions")
    .select("id, is_active")
    .eq("camp_id", campId)
    .gte("start_date", `${year}-01-01`)
    .lte("start_date", `${year}-12-31`);
  if (error) return { switched: false, error: error.message };
  if (!own?.length) return { switched: false };

  const rows = own as { id: string; is_active: boolean | null }[];
  const ids = rows.map((r) => r.id);
  // On first, then the others off, so there is never a moment with no open week.
  if (!rows.some((r) => r.is_active)) {
    const { error: onError } = await db.from("camp_sessions").update({ is_active: true }).eq("camp_id", campId).in("id", ids);
    if (onError) return { switched: false, error: onError.message };
  }
  const { error: offError } = await db
    .from("camp_sessions")
    .update({ is_active: false })
    .eq("camp_id", campId)
    .eq("is_active", true)
    .not("id", "in", `(${ids.join(",")})`);
  if (offError) return { switched: true, error: offError.message };
  return { switched: true };
}
