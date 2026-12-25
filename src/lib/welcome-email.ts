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

export function welcomeEmail(input: { directorName: string; campName: string; slug: string }) {
  const first = input.directorName.trim().split(/\s+/)[0] || "there";
  const subject = `${input.campName} is set up. Here is what to do next`;
  const body = [
    `Hi ${first},`,
    "",
    `${input.campName} is live on Camper Roster, and we've started it for you: this summer's season, a week of camp, boys' and girls' cabins, a registration form for families and volunteers, and the standard emails. Most camps are ready to take registrations the same afternoon. Here is the order to do it in:`,
    "",
    `1. Camp settings: your camp details, your camp week's dates, and your price for one camper. ${SITE}/admin/settings`,
    `2. Registration forms: read each ready-made form, change anything you like, and publish it. ${SITE}/admin/forms`,
    `3. Cabins: rename them or change bed counts to match your camp. ${SITE}/admin/cabins`,
    `4. Team access: invite your registrar and nurse. ${SITE}/admin/staff`,
    `5. Turn on registration and send families your link: ${SITE}/c/${input.slug}`,
    "",
    `Your Home screen shows the next step each time you sign in: ${SITE}/admin`,
    "",
    `Step-by-step guides and short videos for every screen: ${SITE}/help`,
    "",
    `Have last summer's roster in a spreadsheet? Upload it and your families are on file in minutes: ${SITE}/admin/import. If it gives you trouble, reply with the file and we do it for you, free.`,
    "",
    "Any question at all, just reply. A person reads every email.",
    "",
    "Connor",
    "Camper Roster",
  ].join("\n");
  return { subject, body };
}
