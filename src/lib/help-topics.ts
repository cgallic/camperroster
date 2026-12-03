/**
 * The staff Help page (/admin/help): short how-tos for the screens a camp's
 * leadership team uses, written for a volunteer director reading it once.
 *
 * To add a walkthrough video to a topic, paste its https link into `videoUrl`.
 * The page shows a "Watch the video" link only for topics that have one.
 */

export type HelpLink = { href: string; label: string };

export type HelpTopic = {
  id: string;
  title: string;
  /** One line on when you need this. */
  summary: string;
  steps: string[];
  links: HelpLink[];
  /** https link to a short video, or null for none. */
  videoUrl: string | null;
  /** Optional plain-words note under the steps. */
  note?: string;
};

export const HELP_TOPICS: readonly HelpTopic[] = [
  {
    id: "registration",
    title: "Open or close registration, and send private links",
    summary: "Turn sign-ups on for everyone, or let a few people in early with a private link.",
    steps: [
      "Go to Registration forms.",
      "The Registration switch at the top turns every form on or off at once. Only a director can flip it.",
      "When it is on, each form still follows its own Opens and Closes dates. Set those inside the form.",
      "For a test run or a family you want to let in early, use Private invite links. Pick the form, type who it is for, press Create link, then copy it and send it yourself.",
      "\"Create links for every form\" makes one set of links for a group, like the leadership test run.",
      "Private links work even while registration is off. You can revoke a link from the same list.",
    ],
    links: [{ href: "/admin/forms", label: "Registration forms" }],
    videoUrl: null,
  },
  {
    id: "intake",
    title: "Review Current Intake, flags and Accept",
    summary: "See every new registration and volunteer application as it comes in.",
    steps: [
      "Go to Current Intake. Switch between registrations and volunteers with the tabs.",
      "A red Flagged box means an answer needs a look, for example an allergy or a medical note. Read it, then press Mark reviewed.",
      "Volunteer applications have Accept and Not accepted.",
      "Accept shows you the email first. It goes out to the volunteer as soon as you confirm.",
      "Not accepted only records the decision. No email is sent.",
    ],
    links: [{ href: "/admin/intake", label: "Current Intake" }],
    videoUrl: null,
  },
  {
    id: "forms",
    title: "Edit a form, Preview, Publish",
    summary: "Change the questions families answer without breaking the live form.",
    steps: [
      "Go to Registration forms and open the form you want to change.",
      "The box at the top always tells you what families see right now.",
      "Change questions, then press Save draft. A draft is your private copy. Families do not see it.",
      "Press Preview the draft to see the form exactly as a family will. Nothing you type in the preview is sent.",
      "When it looks right, press Publish. Only then do families get the new version.",
      "Open the live form shows the real family link, the one you send out.",
    ],
    note:
      "Published version vs draft: the published version is what families fill out today. The draft is the copy you are still working on. Each Publish makes a new version number, and answers already sent stay with the version they were given on.",
    links: [{ href: "/admin/forms", label: "Registration forms" }],
    videoUrl: null,
  },
  {
    id: "cabins",
    title: "Cabins",
    summary: "Set up cabins and fix the few placements the system gets wrong.",
    steps: [
      "Go to Cabins & waitlist.",
      "Press Add cabin and set its grades, gender and cap (how many campers fit).",
      "Campers are placed for you by grade and gender. You only fix exceptions.",
      "Use Move to another cabin on a camper to change their cabin.",
      "Add counselors to a cabin and use Make lead counselor for the one in charge.",
      "Campers waiting for a spot are on the Waitlist. Open it from the button at the top, and move the next one into a cabin when a spot opens.",
    ],
    links: [
      { href: "/admin/cabins", label: "Cabins & waitlist" },
      { href: "/admin/cabins/waitlist", label: "Waitlist" },
    ],
    videoUrl: null,
  },
  {
    id: "documents",
    title: "Documents and clearances",
    summary: "Medical forms, insurance cards, waivers and volunteer clearances.",
    steps: [
      "Go to Documents.",
      "Review queue: open each upload, then Approve it or send it back with a reason.",
      "Who is missing what: one row per person, the most behind first. Use it to chase people.",
      "Expiring soon: clearances like PGC, VIRTUS and background checks that run out before camp. Chase these early, not at check-in.",
      "Clearances last five years. A returning volunteer who applies with the same email keeps the ones already on file.",
      "At a meeting, Meeting sign-in shows who is still missing a required document.",
    ],
    links: [
      { href: "/admin/documents", label: "Documents" },
      { href: "/admin/meetings", label: "Meeting sign-in" },
    ],
    videoUrl: null,
  },
  {
    id: "reports",
    title: "Reports and email",
    summary: "Pull a list for the kitchen, the nurse or a cabin, and email a group.",
    steps: [
      "Go to Reports & exports.",
      "Use the filters to narrow the list, then download it as a spreadsheet.",
      "Custom reports lets you build a list from any question on your forms, for example every camper with a food allergy. Save it to run again any time.",
      "Email this group turns the filtered list into an email draft. Nothing sends from there.",
      "The draft waits in Family mail. Read it, then approve it to send.",
    ],
    links: [
      { href: "/admin/exports", label: "Reports & exports" },
      { href: "/admin/mail", label: "Family mail" },
    ],
    videoUrl: null,
  },
  {
    id: "automatic-messages",
    title: "Automatic messages",
    summary: "The emails the system sends on its own, like a registration receipt.",
    steps: [
      "Go to Camp settings, then Automatic messages.",
      "Each message shows who gets it, when it goes, and whether you approve it first.",
      "Press Show the current text to read it.",
      "To change the wording, press Edit this message under it, change the text and save.",
      "A director can turn a message off. A turned-off message is not sent.",
    ],
    links: [{ href: "/admin/settings/messages", label: "Automatic messages" }],
    videoUrl: null,
  },
  {
    id: "feedback",
    title: "The Feedback button",
    summary: "Tell us when something is broken or confusing.",
    steps: [
      "Press Feedback at the top right of any staff page.",
      "Say what you were trying to do and what happened. A sentence is enough.",
      "It is sent with the page you were on, so you do not need a screenshot.",
      "Connor reads every one.",
    ],
    links: [{ href: "/admin", label: "Director home" }],
    videoUrl: null,
  },
];

/** Only https video links are shown. */
export function helpVideoUrl(topic: Pick<HelpTopic, "videoUrl">): string | null {
  const value = (topic.videoUrl ?? "").trim();
  return /^https:\/\/\S+$/i.test(value) ? value : null;
}
