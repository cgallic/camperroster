/**
 * The welcome email a new director gets right after creating a camp. It is the
 * first step of a sales cycle with no call: what to do next, in order, with a
 * link for each step and the guides and demo camp for anything unclear.
 *
 * It is queued as an already-approved row in outgoing_messages, so it goes out
 * through the normal dispatch cron (the only path to SMTP) within five minutes
 * and shows in the camp's Family mail as sent.
 */
const SITE = "https://camperroster.com";

/** Where replies to the welcome email go: the inbox a person reads. */
export const WELCOME_REPLY_TO = "director@camperroster.com";

export function welcomeEmail(input: { directorName: string; campName: string; slug: string }) {
  const first = input.directorName.trim().split(/\s+/)[0] || "there";
  const subject = `${input.campName} is set up. Here is what to do next`;
  const body = [
    `Hi ${first},`,
    "",
    `${input.campName} is live on Camper Roster. Most camps are ready to take registrations the same afternoon. Here is the order to do it in:`,
    "",
    `1. Camp settings: your camp details, the season, and your price for one camper. ${SITE}/admin/settings`,
    `2. Registration forms: publish a form for campers and one for volunteers. ${SITE}/admin/forms`,
    `3. Cabins: add your cabins so campers are placed for you. ${SITE}/admin/cabins`,
    `4. Team access: invite your registrar and nurse. ${SITE}/admin/staff`,
    `5. Turn on registration and send families your link: ${SITE}/c/${input.slug}`,
    "",
    `The checklist on Director home tracks all of this for you: ${SITE}/admin`,
    "",
    `Step-by-step guides and short videos for every screen: ${SITE}/help`,
    "",
    "Want your roster from last summer moved in? Reply to this email with the spreadsheet or export and we do it for you, free.",
    "",
    "Any question at all, just reply. A person reads every email.",
    "",
    "Connor",
    "Camper Roster",
  ].join("\n");
  return { subject, body };
}
