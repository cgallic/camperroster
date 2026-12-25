import type { Role } from "./auth";
import type { CampFeature, CampFeatures } from "./camp-features";

export type StaffNavigationItem = {
  href: string;
  label: string;
  shortLabel?: string;
  /** Sub-menu this page sits under; consecutive items with the same group are shown together. */
  group?: string;
  /** One line on what the page is for, shown on hover. */
  description: string;
  roles: readonly Role[];
  /** Hidden when the camp has switched this feature off in Camp settings. */
  feature?: CampFeature;
};

const DIRECTOR: readonly Role[] = ["director"];
const ADMIN: readonly Role[] = ["director", "registrar"];
const CHECK_IN: readonly Role[] = ["director", "registrar", "staff"];
const MEETINGS: readonly Role[] = ["director", "registrar", "red_shirt"];
const COUNSELOR: readonly Role[] = ["director", "counselor", "red_shirt", "staff", "nurse", "registrar"];
const CANTEEN: readonly Role[] = ["director", "staff", "counselor", "registrar"];
const NURSE: readonly Role[] = ["director", "nurse"];

/**
 * The signed-in product map. Keep this aligned with requireArea()/requireRole()
 * on the destination pages: navigation is discoverability, never authorization.
 */
export const STAFF_NAVIGATION: readonly StaffNavigationItem[] = [
  { href: "/admin", label: "Home", shortLabel: "Home", roles: ADMIN, description: "The one thing to do next, and anything waiting on you." },
  { href: "/admin/intake", label: "Current intake", shortLabel: "Intake", group: "Registration", roles: ADMIN, description: "Registrations and volunteer applications as they come in." },
  { href: "/admin/forms", label: "Registration forms", shortLabel: "Forms", group: "Registration", roles: ADMIN, description: "Build the forms families and volunteers fill out, and set when they open." },
  { href: "/admin/cabins", label: "Cabins & waitlist", shortLabel: "Cabins", group: "Registration", roles: ADMIN, description: "Cabin caps, placements, moves and the waitlist." },
  { href: "/admin/returning", label: "Returning people", shortLabel: "Returning", group: "Registration", roles: ADMIN, description: "Last season's campers and volunteers, and who has registered again." },
  { href: "/admin/import", label: "Import a roster", shortLabel: "Import", group: "Registration", roles: ADMIN, description: "Upload last year's spreadsheet to put families and campers on file." },
  { href: "/admin/finance", label: "Finance", roles: ADMIN, description: "Who has paid, who owes, financial aid, refunds and cash or check payments." },
  { href: "/admin/mail", label: "Family mail", shortLabel: "Mail", group: "Mail", roles: ADMIN, description: "Emails from camp to families. Each one is reviewed and approved before it sends." },
  { href: "/admin/bunk-notes", label: "Bunk notes", group: "Mail", roles: ADMIN, feature: "bunk_notes", description: "Notes parents write to their camper during the week, printed and handed out at camp." },
  { href: "/admin/documents", label: "Documents", group: "Records", roles: ADMIN, description: "Review uploaded medical forms, insurance cards and waivers." },
  { href: "/admin/exports", label: "Reports & exports", shortLabel: "Reports", group: "Records", roles: ADMIN, description: "Filter the data into lists and download them, or start an email to that list." },
  { href: "/admin/history", label: "Past years", shortLabel: "Past years", group: "Records", roles: DIRECTOR, description: "Past years' registrations imported from your spreadsheets." },
  // Camp-days tools come after the office ones. Order matters: a nurse, counselor or
  // staff member lands on the first page they can open (medication log or roster).
  { href: "/nurse/emar", label: "Medication log", shortLabel: "Meds", group: "Camp days", roles: NURSE, description: "For the nurse: record each dose of medication given at camp." },
  { href: "/counselor", label: "Counselor roster", shortLabel: "Roster", group: "Camp days", roles: COUNSELOR, description: "For counselors: the campers in their cabin." },
  { href: "/admin/checkin", label: "Check-in", group: "Camp days", roles: CHECK_IN, description: "Use on arrival day to check campers in." },
  { href: "/admin/meetings", label: "Meeting sign-in", shortLabel: "Meetings", group: "Camp days", roles: MEETINGS, description: "Sign volunteers in at a meeting and see who is missing required documents." },
  { href: "/canteen/pos", label: "Canteen", group: "Camp days", roles: CANTEEN, feature: "canteen", description: "The camp store register: campers spend from money their parents put on account." },
  { href: "/admin/staff", label: "Team access", shortLabel: "Team", group: "Camp admin", roles: DIRECTOR, description: "Who can sign in and what each person can see." },
  { href: "/admin/settings", label: "Camp settings", shortLabel: "Settings", group: "Camp admin", roles: DIRECTOR, description: "Camp details, seasons, sessions, family pricing and which features you use." },
  { href: "/billing", label: "Billing", group: "Camp admin", roles: DIRECTOR, description: "Your camp's Camper Roster subscription." },
  { href: "/admin/activity", label: "Activity history", shortLabel: "Activity", group: "Camp admin", roles: DIRECTOR, description: "Who changed what, and when." },
  { href: "/admin/camps/new", label: "Set up a customer camp", shortLabel: "New camp", group: "Camp admin", roles: DIRECTOR, description: "Create a camp for a new customer and invite their director." },
] as const;

/** Routes that render inside the signed-in staff app rather than the public site. */
export const STAFF_PREFIXES = ["/admin", "/nurse", "/counselor", "/canteen", "/billing", "/staff", "/demo-preview"] as const;

export function navigationForRole(role: Role, features?: Partial<CampFeatures>): StaffNavigationItem[] {
  return STAFF_NAVIGATION.filter(
    (item) => item.roles.includes(role) && !(item.feature && features?.[item.feature] === false),
  );
}

export type NavigationEntry =
  | { kind: "link"; item: StaffNavigationItem }
  | { kind: "group"; name: string; items: StaffNavigationItem[] };

/** Up to this many pages show as plain links; sub-menus would only add clicks. */
const FLAT_LIMIT = 5;

/**
 * How the menu bar lays out a role's pages: consecutive pages sharing a group
 * become one sub-menu, a group with one visible page is just a link, and a
 * short menu (a nurse or counselor) is all plain links.
 */
export function navigationEntries(items: readonly StaffNavigationItem[]): NavigationEntry[] {
  if (items.length <= FLAT_LIMIT) return items.map((item) => ({ kind: "link", item }));
  const entries: NavigationEntry[] = [];
  for (const item of items) {
    const last = entries[entries.length - 1];
    if (item.group && last?.kind === "group" && last.name === item.group) last.items.push(item);
    else if (item.group) entries.push({ kind: "group", name: item.group, items: [item] });
    else entries.push({ kind: "link", item });
  }
  return entries.map((entry) => (entry.kind === "group" && entry.items.length === 1 ? { kind: "link", item: entry.items[0] } : entry));
}

/** Where a role lands after signing in: the first page its navigation offers. */
export function homeForRole(role: Role): string {
  return navigationForRole(role)[0]?.href ?? "/no-access";
}
