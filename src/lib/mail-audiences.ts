import type { Recipient } from "./email.ts";
import { emailKey, type ReturningCamperRow, type ReturningVolunteerRow } from "./returning.ts";

/**
 * Mail audiences drawn from people "on file" rather than from this season's
 * registrations. They only ever build a draft: the draft lands on the review
 * queue and goes nowhere until a director or registrar approves it there.
 */

export const ON_FILE_AUDIENCES = ["returning_families", "all_families", "past_volunteers"] as const;
export type OnFileAudience = (typeof ON_FILE_AUDIENCES)[number];

export function isOnFileAudience(value: string | null | undefined): value is OnFileAudience {
  return (ON_FILE_AUDIENCES as readonly string[]).includes(value ?? "");
}

export function onFileAudienceLabel(audience: OnFileAudience, pastLabel: string, activeLabel: string): string {
  switch (audience) {
    case "returning_families":
      return `Returning families from ${pastLabel} who haven't registered for ${activeLabel}`;
    case "all_families":
      return "All families on file";
    case "past_volunteers":
      return `Past volunteers not yet registered for ${activeLabel}`;
  }
}

/** Adds a recipient unless that address is already on the list (case-insensitive). */
function pushUnique(list: Recipient[], seen: Set<string>, recipient: Recipient) {
  const key = emailKey(recipient.email);
  if (!key || seen.has(key)) return;
  seen.add(key);
  list.push({ ...recipient, email: recipient.email.trim() });
}

/**
 * Guardians of past-season campers whose family has not registered anyone for
 * the active season. `registered` on each row is the /admin/returning rule. A
 * family counts as registered once any of its campers is, and an address that
 * belongs to any registered camper is left off too, so nobody who has already
 * signed up gets a "please register" letter.
 */
export function returningFamilyRecipients(campers: ReturningCamperRow[]): Recipient[] {
  const registeredFamilies = new Set(campers.filter((c) => c.registered && c.familyId).map((c) => c.familyId as string));
  const registeredEmails = new Set(
    campers.filter((c) => c.registered).map((c) => emailKey(c.guardianEmail)).filter((k): k is string => Boolean(k)),
  );

  const namesByEmail = new Map<string, string[]>();
  const pending = campers.filter((c) => {
    if (c.registered) return false;
    if (c.familyId && registeredFamilies.has(c.familyId)) return false;
    const key = emailKey(c.guardianEmail);
    if (!key || registeredEmails.has(key)) return false;
    namesByEmail.set(key, [...(namesByEmail.get(key) ?? []), c.name]);
    return true;
  });

  const recipients: Recipient[] = [];
  const seen = new Set<string>();
  for (const c of pending) {
    const key = emailKey(c.guardianEmail) as string;
    pushUnique(recipients, seen, {
      email: c.guardianEmail,
      name: c.guardianName || c.householdName || null,
      context: [c.householdName, `returning camper${(namesByEmail.get(key)?.length ?? 0) > 1 ? "s" : ""}: ${namesByEmail.get(key)?.join(", ")}`]
        .filter(Boolean)
        .join(" · "),
    });
  }
  return recipients;
}

/** Every guardian with an email address on file, one entry per address. */
export function allFamilyRecipients(
  guardians: { email: string | null; name: string; householdName: string }[],
): Recipient[] {
  const recipients: Recipient[] = [];
  const seen = new Set<string>();
  for (const g of guardians) {
    if (!g.email) continue;
    pushUnique(recipients, seen, {
      email: g.email,
      name: g.name || g.householdName || null,
      context: g.householdName ? `${g.householdName} · family on file` : "Family on file",
    });
  }
  return recipients;
}

/**
 * Past volunteers (from the past season's history and from past_volunteer
 * applications on file) with no current application under the same email.
 */
export function pastVolunteerRecipients(volunteers: ReturningVolunteerRow[]): Recipient[] {
  const registeredEmails = new Set(
    volunteers.filter((v) => v.registered).map((v) => emailKey(v.email)).filter((k): k is string => Boolean(k)),
  );
  const recipients: Recipient[] = [];
  const seen = new Set<string>();
  for (const v of volunteers) {
    const key = emailKey(v.email);
    if (v.registered || !key || registeredEmails.has(key)) continue;
    pushUnique(recipients, seen, {
      email: v.email,
      name: v.name,
      context: ["Past volunteer", v.role].filter(Boolean).join(" · "),
    });
  }
  return recipients;
}

/**
 * The filter-built audiences ("volunteers", "teen volunteers", "everyone")
 * mean this season's people. Volunteers imported on file as past_volunteer
 * have not applied this season, so they stay off those lists; they are only
 * reachable through the explicit past-volunteers audience.
 */
export function withoutPastVolunteers<T extends { population: string; isPastVolunteer: boolean }>(people: T[]): T[] {
  return people.filter((p) => p.population === "camper" || !p.isPastVolunteer);
}

export type FormLink = { label: string; url: string };

/** The public form(s) an on-file audience is invited to fill in. */
export function formLinksFor(audience: OnFileAudience, origin: string, campSlug: string): FormLink[] {
  const base = origin.replace(/\/+$/, "");
  const link = (form: string) => `${base}/register/${form}?camp=${encodeURIComponent(campSlug)}`;
  if (audience === "past_volunteers") {
    return [
      { label: "Adult volunteers", url: link("returning_adult") },
      { label: "Teen volunteers", url: link("teen_volunteer") },
    ];
  }
  return [{ label: "Returning family registration", url: link("returning_family") }];
}

/**
 * Puts the form link(s) at the end of the body. A body that already mentions
 * the link (or uses {{form_link}}, which the caller merges) is left alone.
 */
export function appendFormLinks(body: string, links: FormLink[]): string {
  const missing = links.filter((l) => !body.includes(l.url));
  if (missing.length === 0) return body;
  const lines = missing.length === 1
    ? [`Register here: ${missing[0].url}`]
    : missing.map((l) => `${l.label}: ${l.url}`);
  return `${body.replace(/\s+$/, "")}\n\n${lines.join("\n")}`;
}
