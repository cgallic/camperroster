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
  /** When it goes out. */
  when: string;
  channel: MessageChannel;
  /** Sends at once, or waits for a person. */
  approval: string;
  /** Editable wording in Mail > Templates. */
  templateCode?: string;
  /** Where the wording lives when it cannot be edited here. */
  textSource?: string;
  switchKey?: AutomaticMessageSwitch;
};

export const AUTOMATIC_MESSAGES: readonly AutomaticMessage[] = [
  {
    id: "form_confirmation",
    name: "Form received",
    to: "The person who filled in the form (the first email address on it)",
    when: "Right after someone submits a registration or volunteer form",
    channel: "Email",
    approval: "Sends right away, no approval",
    templateCode: "form_received",
    switchKey: "form_confirmation",
  },
  {
    id: "form_director_alert",
    name: "New submission alert",
    to: "The camp director email, plus the CC addresses",
    when: "Right after someone submits a registration or volunteer form",
    channel: "Email",
    approval: "Sends right away, no approval",
    textSource: "Written into the app. Ask Camper Roster to change it.",
    switchKey: "form_director_alert",
  },
  {
    id: "volunteer_accepted_adult",
    name: "Volunteer accepted (adult)",
    to: "The accepted volunteer, with the director copied",
    when: "When a director or registrar clicks Accept on an adult application",
    channel: "Email",
    approval: "The Accept click is the approval. Sends right away",
    templateCode: "volunteer_accepted_adult",
  },
  {
    id: "volunteer_accepted_teen",
    name: "Volunteer accepted (teen)",
    to: "The accepted volunteer, with the director copied",
    when: "When a director or registrar clicks Accept on a teen application",
    channel: "Email",
    approval: "The Accept click is the approval. Sends right away",
    templateCode: "volunteer_accepted_teen",
  },
  {
    id: "balance_reminder",
    name: "Balance reminder",
    to: "Guardians of each household that still owes tuition",
    when: "When staff press Send reminder on the Finance page and confirm",
    channel: "Email",
    approval: "Staff confirm the list, then it sends right away",
    textSource: "Written into the app. Ask Camper Roster to change it.",
    switchKey: "balance_reminder",
  },
  {
    id: "documents_reminder",
    name: "Missing documents reminder",
    to: "Guardians of each household with required paperwork missing",
    when: "When staff press Send reminder on the Documents page and confirm",
    channel: "Email",
    approval: "Staff confirm the list, then it sends right away",
    textSource: "Written into the app. Ask Camper Roster to change it.",
    switchKey: "documents_reminder",
  },
  {
    id: "payment_receipt",
    name: "Payment receipt",
    to: "The person who paid (or the household's guardians)",
    when: "Right after an online card payment goes through",
    channel: "Email",
    approval: "Sends right away, no approval",
    textSource: "Written into the app. Ask Camper Roster to change it.",
  },
  {
    id: "staff_invitation",
    name: "Team invitation",
    to: "The person being invited to the team",
    when: "When a director invites someone in Team access, or a new camp is set up",
    channel: "Email",
    approval: "Sends right away, no approval",
    textSource: "Sign-in email. Its wording is set in the Camper Roster login service, not in this app.",
  },
  {
    id: "family_portal_access",
    name: "Family portal sign-in link",
    to: "The guardian on the registration",
    when: "When a family asks for portal access after registering",
    channel: "Email",
    approval: "Sends right away, no approval",
    textSource: "Sign-in email. Its wording is set in the Camper Roster login service, not in this app.",
  },
  {
    id: "password_reset",
    name: "Password reset",
    to: "Whoever asks for it on the sign-in page",
    when: "When someone clicks Forgot password",
    channel: "Email",
    approval: "Sends right away, no approval",
    textSource: "Sign-in email. Its wording is set in the Camper Roster login service, not in this app.",
  },
];
