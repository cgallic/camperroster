import { FORM_AUDIENCES, AUDIENCE_LABELS, type FormAudience, type RegistrationPeriod } from "./forms.ts";

/**
 * What Director Home and Current Intake say about a camp that has nothing in
 * yet: which forms are taking registrations (and why not), what is waiting on
 * the director, and what setup is left. Plain inputs in, plain rows out, so the
 * wording can be tested without a database.
 */

// Form status ---------------------------------------------------------------------

export type PeriodStatusReason =
  | "accepting"
  | "private_link"
  | "switch_off"
  | "closed"
  | "not_yet_open"
  | "window_closed"
  | "no_published_form";

export type PeriodStatus = { accepting: boolean; reason: PeriodStatusReason; label: string; detail: string | null };

type PeriodWindow = Pick<RegistrationPeriod, "visibility" | "opens_at" | "closes_at">;

/**
 * Whether a period takes submissions right now, and the one reason that
 * matters most when it does not. Mirrors canViewPeriod plus "is there a live
 * form": the camp switch closes everything, then the period itself, then the
 * form.
 */
export function periodStatus(input: {
  campOpen: boolean;
  period: PeriodWindow;
  hasPublishedForm: boolean;
  now?: Date;
  formatDate?: (iso: string) => string;
}): PeriodStatus {
  const now = input.now ?? new Date();
  const fmt = input.formatDate ?? formatShortDate;
  const { period } = input;
  if (!input.campOpen) {
    return { accepting: false, reason: "switch_off", label: "Not accepting", detail: "Registration is switched off for the whole camp." };
  }
  if (period.visibility === "closed") {
    return { accepting: false, reason: "closed", label: "Not accepting", detail: "This form is set to closed." };
  }
  if (period.opens_at && now < new Date(period.opens_at)) {
    return { accepting: false, reason: "not_yet_open", label: "Not accepting", detail: `Opens ${fmt(period.opens_at)}.` };
  }
  if (period.closes_at && now >= new Date(period.closes_at)) {
    return { accepting: false, reason: "window_closed", label: "Not accepting", detail: `Closed ${fmt(period.closes_at)}.` };
  }
  if (!input.hasPublishedForm) {
    return { accepting: false, reason: "no_published_form", label: "Not accepting", detail: "No form is published yet." };
  }
  if (period.visibility === "link_only") {
    return { accepting: true, reason: "private_link", label: "Accepting", detail: "Only people with the private link can open it." };
  }
  return { accepting: true, reason: "accepting", label: "Accepting", detail: null };
}

export type FormVersion = { id: string; version: number; published_at: string | null };

/**
 * The live version, and an unpublished edit newer than it. An unpublished
 * version older than the live one is a superseded copy, not a draft waiting to
 * go out, so it is not reported.
 */
export function pickVersions<T extends FormVersion>(defs: readonly T[]): { live: T | null; draft: T | null } {
  const byVersion = [...defs].sort((a, b) => b.version - a.version);
  const live = byVersion.find((d) => d.published_at) ?? null;
  const draft = byVersion.find((d) => !d.published_at && (!live || d.version > live.version)) ?? null;
  return { live, draft };
}

/**
 * The link a family opens. The public form needs the camp slug to know which
 * camp it is, and a private-link period needs its token.
 */
export function publicFormPath(
  audience: string,
  campSlug: string | null,
  period: { visibility: string; access_token?: string | null },
): string | null {
  if (!campSlug) return null;
  const params = new URLSearchParams({ camp: campSlug });
  if (period.visibility === "link_only" && period.access_token) params.set("token", period.access_token);
  return `/register/${encodeURIComponent(audience)}?${params.toString()}`;
}

export function audienceLabel(audience: string): string {
  return AUDIENCE_LABELS[audience as FormAudience] ?? audience.replace(/_/g, " ");
}

export function formatShortDate(iso: string): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "America/New_York",
  }).format(new Date(iso));
}

export function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "America/New_York",
  }).format(new Date(iso));
}

// Needs your action -----------------------------------------------------------------

export const ACTION_KEYS = [
  "held",
  "flagged",
  "registrations",
  "volunteers",
  "documents",
  "mail",
  "drafts",
  "invitations",
  "waitlist",
] as const;
export type ActionKey = (typeof ACTION_KEYS)[number];

export type ActionItem = { key: ActionKey; count: number; label: string; href: string };

/** Registration statuses a person has not looked at yet. */
export const UNREVIEWED_REGISTRATION_STATUSES = ["submitted"] as const;

/**
 * Volunteer applications nobody has moved on yet. The form intake writes
 * `application_submitted`; older rows say `submitted` or `pending`; a null
 * status shows as submitted on Current Intake, so it counts too.
 */
export const PENDING_VOLUNTEER_FILTER = "status.is.null,status.in.(submitted,application_submitted,pending)";

const ACTION_COPY: Record<ActionKey, { one: string; many: string; href: string }> = {
  held: { one: "camper held for review", many: "campers held for review", href: "/admin/intake?flagged=1" },
  flagged: { one: "flagged answer to review", many: "flagged answers to review", href: "/admin/intake?flagged=1" },
  registrations: { one: "new camper registration to review", many: "new camper registrations to review", href: "/admin/intake" },
  volunteers: { one: "volunteer application waiting", many: "volunteer applications waiting", href: "/admin/intake" },
  documents: { one: "document to review", many: "documents to review", href: "/admin/documents" },
  mail: { one: "email waiting for your approval", many: "emails waiting for your approval", href: "/admin/mail" },
  drafts: { one: "form with unpublished changes", many: "forms with unpublished changes", href: "/admin/forms" },
  invitations: { one: "staff invite not accepted yet", many: "staff invites not accepted yet", href: "/admin/staff" },
  waitlist: { one: "person on the waitlist", many: "people on the waitlist", href: "/admin/cabins/waitlist" },
};

/** Only the items with something in them, in a fixed order. A missing count is zero. */
export function buildActionItems(
  counts: Partial<Record<ActionKey, number | null | undefined>>,
  hrefs: Partial<Record<ActionKey, string>> = {},
): ActionItem[] {
  return ACTION_KEYS.flatMap((key) => {
    const count = counts[key] ?? 0;
    if (!(count > 0)) return [];
    const copy = ACTION_COPY[key];
    return [{ key, count, label: count === 1 ? copy.one : copy.many, href: hrefs[key] ?? copy.href }];
  });
}

// Setup checklist -------------------------------------------------------------------

export type SetupKey =
  | "camp_details"
  | "season"
  | "forms"
  | "registration_on"
  | "pricing"
  | "family_discounts"
  | "cabins"
  | "payments"
  | "staff"
  | "meeting";

export type SetupItem = { key: SetupKey; label: string; done: boolean; detail: string | null; href: string };

export type CampDetailsInput = {
  name?: string | null;
  location?: string | null;
  director_name?: string | null;
  director_email?: string | null;
  director_phone?: string | null;
};

export type TierRow = { camper_count: number; early_cents: number | null; regular_cents: number | null };

export type SetupInputs = {
  /** Null when the camp row could not be read. */
  camp: CampDetailsInput | null;
  hasActiveSeason: boolean;
  /** Audiences of the active season that have a published form. */
  publishedAudiences: readonly string[];
  registrationOpen: boolean;
  /** Null when the table could not be read. */
  tiers: readonly TierRow[] | null;
  cabinCount: number | null;
  /** Online card payments for tuition are switched on. */
  onlinePayments: boolean;
  /** Staff who can sign in, other than directors. */
  nonDirectorMembers: number | null;
  /** Invites sent to staff that are still waiting to be accepted. */
  pendingStaffInvites: number | null;
  /** Meetings set up for the active season. */
  meetingCount: number | null;
};

const CAMP_DETAIL_FIELDS: Array<[keyof CampDetailsInput, string]> = [
  ["name", "camp name"],
  ["location", "location"],
  ["director_name", "director name"],
  ["director_email", "director email"],
  ["director_phone", "director phone"],
];

/** The camp-detail fields still blank, in plain words. */
export function missingCampDetails(camp: CampDetailsInput | null): string[] {
  if (!camp) return CAMP_DETAIL_FIELDS.map(([, label]) => label);
  return CAMP_DETAIL_FIELDS.filter(([key]) => !String(camp[key] ?? "").trim()).map(([, label]) => label);
}

function hasPrice(tier: TierRow | undefined): tier is TierRow {
  return Boolean(tier) && ((tier!.regular_cents ?? 0) > 0 || (tier!.early_cents ?? 0) > 0);
}

/**
 * Family pricing lives in pricing_tiers: a household of N campers pays the
 * N-camper tier. A discount is entered when some 2+ camper tier costs less than
 * N single-camper prices. Tiers that are exact multiples mean no discount yet.
 */
export function familyDiscountsSet(tiers: readonly TierRow[] | null): boolean {
  if (!tiers) return false;
  const single = tiers.find((t) => t.camper_count === 1);
  if (!hasPrice(single)) return false;
  return tiers.some((t) => {
    if (t.camper_count < 2 || !hasPrice(t)) return false;
    const regularLess = (t.regular_cents ?? 0) > 0 && (t.regular_cents ?? 0) < t.camper_count * (single.regular_cents ?? 0);
    const earlyLess = (t.early_cents ?? 0) > 0 && (t.early_cents ?? 0) < t.camper_count * (single.early_cents ?? 0);
    return regularLess || earlyLess;
  });
}

function joinWords(words: string[]): string {
  if (words.length <= 1) return words.join("");
  return `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`;
}

export function buildSetupChecklist(input: SetupInputs): SetupItem[] {
  const missingDetails = missingCampDetails(input.camp);
  const missingAudiences = FORM_AUDIENCES.filter((a) => !input.publishedAudiences.includes(a)).map(audienceLabel);
  const tiers = input.tiers ?? [];
  const singleTier = tiers.find((t) => t.camper_count === 1);
  const members = input.nonDirectorMembers ?? 0;
  const invites = input.pendingStaffInvites ?? 0;
  const meetings = input.meetingCount ?? 0;
  const cabins = input.cabinCount ?? 0;

  return [
    {
      key: "camp_details",
      label: "Camp details filled in",
      done: missingDetails.length === 0,
      detail: missingDetails.length ? `Add the ${joinWords(missingDetails)}.` : null,
      href: "/admin/settings",
    },
    {
      key: "season",
      label: "Active season set",
      done: input.hasActiveSeason,
      detail: input.hasActiveSeason ? null : "Pick the season you are registering for.",
      href: "/admin/settings",
    },
    {
      key: "forms",
      label: "Every audience has a published form",
      done: input.hasActiveSeason && missingAudiences.length === 0,
      detail: !input.hasActiveSeason
        ? "Set an active season first."
        : missingAudiences.length
          ? `No live form for ${joinWords(missingAudiences)}.`
          : null,
      href: "/admin/forms",
    },
    {
      key: "registration_on",
      label: "Registration is on",
      done: input.registrationOpen,
      detail: input.registrationOpen ? null : "The camp-wide switch is off, so no form takes submissions.",
      href: "/admin/forms",
    },
    {
      key: "pricing",
      label: "Prices set",
      done: hasPrice(singleTier),
      detail: hasPrice(singleTier) ? null : "Enter the price for one camper this season.",
      href: "/admin/settings",
    },
    {
      key: "family_discounts",
      label: "Family discounts entered",
      done: familyDiscountsSet(input.tiers),
      detail: familyDiscountsSet(input.tiers)
        ? null
        : "Prices for 2, 3 and 4 campers are full price. Enter the family discount amounts.",
      href: "/admin/settings",
    },
    {
      key: "cabins",
      label: "Cabins created",
      done: cabins > 0,
      detail: cabins > 0 ? null : "Add cabins so placements and bed counts work.",
      href: "/admin/cabins",
    },
    {
      key: "payments",
      label: "Online payments connected",
      done: input.onlinePayments,
      detail: input.onlinePayments ? null : "Card payments are not on yet, so families pay by check. Ask Camper Roster support to connect them.",
      href: "/admin/finance",
    },
    {
      key: "staff",
      label: "Registrar or other staff invited",
      done: members > 0 || invites > 0,
      detail:
        members > 0
          ? null
          : invites > 0
            ? invites === 1
              ? "Invite sent, not accepted yet."
              : `${invites} invites sent, not accepted yet.`
            : "Invite a registrar so you are not the only one who can sign in.",
      href: "/admin/staff",
    },
    {
      key: "meeting",
      label: "Volunteer meeting scheduled",
      done: meetings > 0,
      detail: meetings > 0 ? null : "Set up the volunteer meeting for this season.",
      href: "/admin/meetings",
    },
  ];
}
