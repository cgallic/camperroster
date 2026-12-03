/* eslint-disable @typescript-eslint/no-explicit-any */

/**
 * The on/off switches for messages the system sends on its own, stored in
 * camps.automatic_message_settings as {"<key>": false}. A key that is missing
 * means on, so a camp that never opened the page keeps sending everything.
 */

export const AUTOMATIC_MESSAGE_SWITCHES = [
  "form_confirmation",
  "form_director_alert",
  "balance_reminder",
  "documents_reminder",
] as const;

export type AutomaticMessageSwitch = (typeof AUTOMATIC_MESSAGE_SWITCHES)[number];

export type AutomaticMessageSettings = Partial<Record<AutomaticMessageSwitch, boolean>>;

export function isAutomaticMessageSwitch(key: unknown): key is AutomaticMessageSwitch {
  return typeof key === "string" && (AUTOMATIC_MESSAGE_SWITCHES as readonly string[]).includes(key);
}

/** Known keys with boolean values only; anything else in the column is ignored. */
export function normalizeAutomaticMessageSettings(raw: unknown): AutomaticMessageSettings {
  const out: AutomaticMessageSettings = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (isAutomaticMessageSwitch(key) && typeof value === "boolean") out[key] = value;
  }
  return out;
}

export function isAutomaticMessageOn(settings: unknown, key: AutomaticMessageSwitch): boolean {
  return normalizeAutomaticMessageSettings(settings)[key] !== false;
}

/** The settings with one switch changed. */
export function withAutomaticMessage(settings: unknown, key: AutomaticMessageSwitch, on: boolean): AutomaticMessageSettings {
  return { ...normalizeAutomaticMessageSettings(settings), [key]: on };
}

/**
 * Reads the camp's switches. A database without the column, or any read
 * error, counts as everything on: a missing migration must never silence mail.
 */
export async function loadAutomaticMessageSettings(db: any, campId: string): Promise<AutomaticMessageSettings> {
  try {
    const { data, error } = await db.from("camps").select("automatic_message_settings").eq("id", campId).maybeSingle();
    if (error) return {};
    return normalizeAutomaticMessageSettings(data?.automatic_message_settings);
  } catch {
    return {};
  }
}

/** Plain refusal when a staff-pressed reminder is switched off. */
export function switchedOffMessage(name: string): string {
  return `${name} are switched off. Turn them on in Camp settings > Automatic messages.`;
}

// ---------------------------------------------------------------------------
// The inventory shown in Camp settings > Automatic messages
// ---------------------------------------------------------------------------

export type MessageChannel = "Email" | "Text";

export type AutomaticMessage = {
  id: string;
  name: string;
  /** Who receives it. */
  to: string;
  /** What makes it go out. */
  trigger: string;
  /** When it goes out, once triggered. */
  when: string;
  channel: MessageChannel;
  /** Sends at once, or waits for a person. */
  approval: string;
  /** Wording the camp can edit and preview on the page (email_templates code). */
  templateCode?: string;
  /** For a per-group receipt: the code used when this one is not saved. */
  fallbackCode?: string;
  /** Uses the wording of another message on the list, edited there. */
  sameWordingAs?: string;
  /** Where the wording lives when it cannot be edited here. */
  textSource?: string;
  switchKey?: AutomaticMessageSwitch;
  /** Timing comes from the camp's reminder days (set on the page). */
  scheduled?: boolean;
};

const AT_ONCE = "Right away";
const FORM_SUBMITTED = "Someone submits a registration or volunteer form";

export const AUTOMATIC_MESSAGES: readonly AutomaticMessage[] = [
  {
    id: "form_confirmation",
    name: "Form received (all forms)",
    to: "The person who filled in the form (the first email address on it)",
    trigger: FORM_SUBMITTED,
    when: AT_ONCE,
    channel: "Email",
    approval: "Sends right away, no approval",
    templateCode: "form_received",
    switchKey: "form_confirmation",
  },
  {
    id: "form_confirmation_family",
    name: "Form received: families",
    to: "The parent or guardian who filled in a family registration form",
    trigger: "A family submits a New or Returning Family form",
    when: AT_ONCE,
    channel: "Email",
    approval: "Sends right away, no approval",
    templateCode: "form_received_family",
    fallbackCode: "form_received",
    switchKey: "form_confirmation",
  },
  {
    id: "form_confirmation_adult",
    name: "Form received: adult volunteers",
    to: "The adult who filled in a volunteer application",
    trigger: "An adult submits a New or Returning Adult Volunteer form",
    when: AT_ONCE,
    channel: "Email",
    approval: "Sends right away, no approval",
    templateCode: "form_received_adult",
    fallbackCode: "form_received",
    switchKey: "form_confirmation",
  },
  {
    id: "form_confirmation_teen",
    name: "Form received: teen volunteers",
    to: "The teen who filled in a teen volunteer application",
    trigger: "A teen submits a Teen Volunteer form",
    when: AT_ONCE,
    channel: "Email",
    approval: "Sends right away, no approval",
    templateCode: "form_received_teen",
    fallbackCode: "form_received",
    switchKey: "form_confirmation",
  },
  {
    id: "form_director_alert",
    name: "New submission alert",
    to: "The camp director email, plus the CC addresses",
    trigger: FORM_SUBMITTED,
    when: AT_ONCE,
    channel: "Email",
    approval: "Sends right away, no approval",
    textSource: "Goes to your team only. Written into the app. Ask Camper Roster to change it.",
    switchKey: "form_director_alert",
  },
  {
    id: "volunteer_accepted_adult",
    name: "Volunteer accepted (adult)",
    to: "The accepted volunteer, with the director copied",
    trigger: "A director or registrar clicks Accept on an adult application",
    when: AT_ONCE,
    channel: "Email",
    approval: "The Accept click is the approval. Sends right away",
    templateCode: "volunteer_accepted_adult",
  },
  {
    id: "volunteer_accepted_teen",
    name: "Volunteer accepted (teen)",
    to: "The accepted volunteer, with the director copied",
    trigger: "A director or registrar clicks Accept on a teen application",
    when: AT_ONCE,
    channel: "Email",
    approval: "The Accept click is the approval. Sends right away",
    templateCode: "volunteer_accepted_teen",
  },
  {
    id: "balance_reminder",
    name: "Balance reminder",
    to: "Guardians of each household that still owes tuition",
    trigger: "Staff press Send reminder on the Finance page and confirm",
    when: AT_ONCE,
    channel: "Email",
    approval: "Staff confirm the list, then it sends right away",
    templateCode: "balance_reminder",
    switchKey: "balance_reminder",
  },
  {
    id: "documents_reminder",
    name: "Missing documents reminder",
    to: "Guardians of each household with required paperwork missing",
    trigger: "Staff press Send reminder on the Documents page and confirm",
    when: AT_ONCE,
    channel: "Email",
    approval: "Staff confirm the list, then it sends right away",
    templateCode: "documents_reminder",
    switchKey: "documents_reminder",
  },
  {
    id: "documents_reminder_scheduled",
    name: "Missing documents reminder (scheduled)",
    to: "Guardians of each household with required paperwork missing",
    trigger: "The forms due date of the active season comes near, then passes",
    when: "Set below",
    channel: "Email",
    approval: "Sends on its own, no approval. Each household gets each reminder once",
    sameWordingAs: "documents_reminder",
    switchKey: "documents_reminder",
    scheduled: true,
  },
  {
    id: "payment_receipt",
    name: "Payment receipt",
    to: "The person who paid (or the household's guardians)",
    trigger: "An online card payment goes through",
    when: AT_ONCE,
    channel: "Email",
    approval: "Sends right away, no approval",
    templateCode: "payment_receipt",
  },
  {
    id: "staff_invitation",
    name: "Team invitation",
    to: "The person being invited to the team",
    trigger: "A director invites someone in Team access, or a new camp is set up",
    when: AT_ONCE,
    channel: "Email",
    approval: "Sends right away, no approval",
    textSource: "Sign-in email. Its wording is set in the Camper Roster login service, not in this app.",
  },
  {
    id: "family_portal_access",
    name: "Family portal sign-in link",
    to: "The guardian on the registration",
    trigger: "A family asks for portal access after registering",
    when: AT_ONCE,
    channel: "Email",
    approval: "Sends right away, no approval",
    textSource: "Sign-in email. Its wording is set in the Camper Roster login service, not in this app.",
  },
  {
    id: "password_reset",
    name: "Password reset",
    to: "Whoever asks for it on the sign-in page",
    trigger: "Someone clicks Forgot password",
    when: AT_ONCE,
    channel: "Email",
    approval: "Sends right away, no approval",
    textSource: "Sign-in email. Its wording is set in the Camper Roster login service, not in this app.",
  },
];
