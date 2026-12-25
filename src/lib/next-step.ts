import type { ActionItem, ActionKey, SetupItem } from "./setup-status.ts";

/**
 * The one thing Director Home puts at the top: people waiting on the camp
 * first, then the next piece of setup, then "share your link" once a camp is
 * ready. Everything else on the page sits below it, folded away.
 */

export type NextStep = {
  kind: "action" | "setup" | "share" | "clear";
  title: string;
  detail: string | null;
  href: string | null;
  cta: string | null;
  /** Which "needs your action" item this is, so the page does not list it twice. */
  actionKey?: ActionKey;
  /** Full public link to copy, for the "share" step. */
  shareUrl?: string;
};

/** Waiting items the director can act on. Unaccepted invites and the waitlist only wait. */
const ACTION_CTA: Partial<Record<ActionKey, string>> = {
  held: "Review campers",
  flagged: "Review answers",
  registrations: "Review registrations",
  volunteers: "Review applications",
  documents: "Review documents",
  mail: "Review emails",
  drafts: "Publish changes",
};

/**
 * Setup in the order a new camp should do it. Keys not listed here (new
 * checklist items) come after these, in checklist order. Online payments are
 * connected by Camper Roster support, so they are never the director's step.
 */
const SETUP_ORDER: readonly string[] = [
  "camp_details",
  "season",
  "pricing",
  "cabins",
  "forms",
  "registration_on",
  "staff",
  "family_discounts",
  "meeting",
];
const NOT_DIRECTOR_STEPS = new Set(["payments"]);

const SETUP_COPY: Record<string, { title: string; cta: string }> = {
  camp_details: { title: "Fill in your camp details", cta: "Open camp settings" },
  season: { title: "Pick the season you are registering for", cta: "Open camp settings" },
  pricing: { title: "Set your camp price", cta: "Set price" },
  cabins: { title: "Add your cabins", cta: "Add cabins" },
  forms: { title: "Publish your registration forms", cta: "Open forms" },
  registration_on: { title: "Turn registration on", cta: "Open forms" },
  staff: { title: "Invite your registrar", cta: "Invite staff" },
  family_discounts: { title: "Enter your family discounts", cta: "Set discounts" },
  meeting: { title: "Schedule the volunteer meeting", cta: "Set up meeting" },
};

export function orderSetupSteps(items: readonly SetupItem[]): SetupItem[] {
  const rank = (key: string) => {
    const i = SETUP_ORDER.indexOf(key);
    return i === -1 ? SETUP_ORDER.indexOf("staff") + 0.5 : i;
  };
  return items
    .map((item, index) => ({ item, index }))
    .sort((a, b) => rank(a.item.key) - rank(b.item.key) || a.index - b.index)
    .map(({ item }) => item);
}

export function pickNextStep(input: {
  actionItems: readonly ActionItem[];
  /** Null for people who do not run setup (registrars). */
  setupItems: readonly SetupItem[] | null;
  /** Full URL of a public family form that is taking registrations. */
  shareUrl?: string | null;
}): NextStep {
  const action = input.actionItems.find((item) => ACTION_CTA[item.key]);
  if (action) {
    return {
      kind: "action",
      title: `${action.count} ${action.label}`,
      detail: null,
      href: action.href,
      cta: ACTION_CTA[action.key] ?? "Open",
      actionKey: action.key,
    };
  }

  const setup = orderSetupSteps(input.setupItems ?? []).find((item) => !item.done && !NOT_DIRECTOR_STEPS.has(item.key));
  if (setup) {
    const copy = SETUP_COPY[setup.key];
    return {
      kind: "setup",
      title: copy?.title ?? setup.label,
      detail: setup.detail,
      href: setup.href,
      cta: copy?.cta ?? "Do this",
    };
  }

  if (input.shareUrl) {
    return {
      kind: "share",
      title: "Share your registration link",
      detail: "Your camp is set up and taking registrations. Send this link to families, or put it on your website.",
      href: input.shareUrl,
      cta: "Open the form",
      shareUrl: input.shareUrl,
    };
  }

  return { kind: "clear", title: "Nothing needs you right now", detail: "New registrations and anything to review will show up here.", href: null, cta: null };
}

/** A family form that anyone can open now, preferring new families (the link a camp shares). */
export function shareablePath(rows: readonly { audience: string; status: { accepting: boolean; reason: string }; publicPath: string | null }[]): string | null {
  const open = rows.filter((r) => r.status.accepting && r.status.reason === "accepting" && r.publicPath);
  const pick = open.find((r) => r.audience === "new_family") ?? open.find((r) => r.audience === "returning_family") ?? open[0];
  return pick?.publicPath ?? null;
}
