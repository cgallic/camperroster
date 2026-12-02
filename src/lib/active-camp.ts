/**
 * Which camp a signed-in user is acting for, when they belong to more than one.
 *
 * The choice is a cookie holding a camp id. The cookie is only a preference:
 * it is honored when, and only when, the user has a camp_members row for that
 * camp. Otherwise the earliest membership wins, which is what every
 * single-camp account has always seen.
 *
 * Pure so it can be tested without a request or a database.
 */

export const ACTIVE_CAMP_COOKIE = "cr_camp";

/** One year. The cookie is a preference, re-checked against membership on every read. */
export const ACTIVE_CAMP_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

export const ACTIVE_CAMP_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: true,
  sameSite: "lax" as const,
  path: "/",
  maxAge: ACTIVE_CAMP_COOKIE_MAX_AGE,
};

export interface MembershipRow {
  camp_id: string;
  role: string;
  created_at?: string | null;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isCampIdShape(value: unknown): value is string {
  return typeof value === "string" && UUID.test(value);
}

/** Earliest first; rows without a timestamp sort last; ties keep input order. */
export function sortMemberships<T extends MembershipRow>(rows: readonly T[]): T[] {
  return rows
    .map((row, index) => ({ row, index }))
    .sort((a, b) => {
      const at = a.row.created_at ? Date.parse(a.row.created_at) : Number.POSITIVE_INFINITY;
      const bt = b.row.created_at ? Date.parse(b.row.created_at) : Number.POSITIVE_INFINITY;
      if (at !== bt) return at < bt ? -1 : 1;
      return a.index - b.index;
    })
    .map(({ row }) => row);
}

/**
 * The membership to act under: the cookie's camp if the user really belongs to
 * it, else the earliest membership, else null.
 */
export function pickActiveMembership<T extends MembershipRow>(
  rows: readonly T[] | null | undefined,
  cookieCampId: string | null | undefined
): T | null {
  const sorted = sortMemberships(rows ?? []);
  if (sorted.length === 0) return null;
  if (isCampIdShape(cookieCampId)) {
    const wanted = cookieCampId.toLowerCase();
    const chosen = sorted.find((row) => row.camp_id.toLowerCase() === wanted);
    if (chosen) return chosen;
  }
  return sorted[0];
}
