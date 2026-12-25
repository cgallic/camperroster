/**
 * The staff Help page (/admin/help): short how-tos for the screens a camp's
 * leadership team uses, written for a volunteer director reading it once.
 *
 * The same topics are the public help center at /help (one page per topic),
 * so a camp can read how everything works before signing up.
 *
 * To add a walkthrough video to a topic, put its https link or a file under
 * /videos/ into `videoUrl`. Only topics with one show a video.
 */

export type HelpLink = { href: string; label: string };

export type HelpTopic = {
  id: string;
  title: string;
  /** One line on when you need this. */
  summary: string;
  steps: string[];
  links: HelpLink[];
  /** https link or /videos/... file of a short video, or null for none. */
  videoUrl: string | null;
  /** Poster image for a /videos/ file. */
  videoPoster?: string;
  /** Staff screen to open in the demo camp from the public help page. */
  demoPath?: string;
  /** Optional plain-words note under the steps. */
  note?: string;
};

export const HELP_TOPICS: readonly HelpTopic[] = [
  {
    id: "getting-started",
    title: "Set up your camp, start to finish",
    summary: "Everything to do between creating your camp and opening registration. Most camps finish in an afternoon.",
    steps: [
      "Create your camp at camperroster.com/start. It takes about two minutes and asks for no card.",
      "You land on Home. The card at the top shows the one next step, with a button that takes you to the screen that does it. The full setup checklist is folded underneath.",
      "Camp settings: fill in your camp details, pick the season you are registering for, and enter the price for one camper. Add family discount amounts if you give them.",
      "Registration forms: publish a form for each group that signs up, like campers and volunteers.",
      "Cabins & waitlist: add your cabins so campers are placed and bed counts work.",
      "Team access: invite your registrar, nurse and other staff by email.",
      "Turn on the Registration switch and send families your camp link.",
    ],
    note: "Card payments for families are switched on for you by Camper Roster. Until then families pay you by check, and everything else works.",
    links: [
      { href: "/admin", label: "Home" },
      { href: "/admin/settings", label: "Camp settings" },
    ],
    videoUrl: "/videos/camperroster-overview.mp4",
    videoPoster: "/videos/camperroster-overview-poster.png",
    demoPath: "/admin",
  },
  {
    id: "import-roster",
    title: "Import last year's roster from a spreadsheet",
    summary: "Put your families and campers on file from an Excel or CSV file, so you don't start from a blank screen.",
    steps: [
      "Go to Import a roster under Registration. Export your roster from your old system, or download a Google Sheet as .xlsx or .csv.",
      "Drop the file in. Camper Roster reads the header row and guesses which column is the camper's name, birth date, gender, grade, parent email and so on.",
      "Check the matches. Fix any column that's wrong and set the ones you don't need, like T-shirt size, to Leave out.",
      "Say which summer these campers came, so they show under Returning people and you can invite them back.",
      "The next screen shows how many families are new, who is already on file, and any rows that need fixing, with the reason. Press Import.",
      "Made a mistake? Undo it from Past imports on the same page. Undo removes the people it added and puts back any blanks it filled in on people already on file, unless your team has changed them since.",
    ],
    note: "Parents are matched by email and campers by name and birth date, so importing the same file twice adds nobody twice. An import never creates registrations, invoices or emails.",
    links: [{ href: "/admin/import", label: "Import a roster" }],
    videoUrl: null,
    demoPath: "/admin/import",
  },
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
    demoPath: "/admin/forms",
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
    demoPath: "/admin/intake",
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
    demoPath: "/admin/forms",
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
    videoUrl: "/videos/camperroster-cabins.mp4",
    videoPoster: "/videos/camperroster-cabins-poster.png",
    demoPath: "/admin/cabins",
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
    demoPath: "/admin/documents",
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
    demoPath: "/admin/exports",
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
    demoPath: "/admin/settings/messages",
  },
  {
    id: "team",
    title: "Invite your team and pick their roles",
    summary: "Give each person the screens they need and nothing they shouldn't see.",
    steps: [
      "Go to Team access.",
      "Type the person's email, pick a role, and press Invite.",
      "Director: everything, including team access and billing. Registrar: registrations, forms, cabins, documents, mail and reports, but not health records.",
      "Nurse: health profiles and the medication log. Red shirt: volunteer applications, references and background checks.",
      "Counselor: their own cabin roster and the canteen. Staff: check-in, the counselor roster and the canteen.",
      "Until they accept, the invite shows as Waiting to accept. Use Resend / get link to send it again.",
    ],
    links: [{ href: "/admin/staff", label: "Team access" }],
    videoUrl: "/videos/camperroster-team-roles.mp4",
    videoPoster: "/videos/camperroster-team-roles-poster.png",
    demoPath: "/admin/staff",
  },
  {
    id: "medications",
    title: "Medications and the nurse's dose log",
    summary: "Record each camper's medications once, then log every dose at meal times.",
    steps: [
      "Only directors and nurses can open the medication screens.",
      "Under Medication orders, press Add medication and enter the medication, dose, route, the times each day, and start and end dates. Mark it Prescribed or Parent-supplied (over the counter).",
      "Medication administration lists what is due, by time of day.",
      "Tap a dose when it is given. It is stamped with the time and the nurse who gave it.",
      "Press Stop on an order when a camper no longer takes it. Show stopped brings stopped orders back into view.",
    ],
    links: [{ href: "/nurse/emar", label: "Medication log" }],
    videoUrl: "/videos/camperroster-emar.mp4",
    videoPoster: "/videos/camperroster-emar-poster.png",
    demoPath: "/nurse/emar",
  },
  {
    id: "canteen",
    title: "Run the canteen without cash",
    summary: "Charge snacks and souvenirs to each camper's canteen wallet.",
    steps: [
      "Open the Canteen wallet register.",
      "Choose a registered camper, or search wallets by name. Their available balance shows.",
      "Enter the sale total and a receipt note saying what was bought. The note is required for the audit trail.",
      "Press Charge wallet. A charge can't be more than the camper has left.",
    ],
    links: [{ href: "/canteen/pos", label: "Canteen register" }],
    videoUrl: "/videos/camperroster-pos.mp4",
    videoPoster: "/videos/camperroster-pos-poster.png",
    demoPath: "/canteen/pos",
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
    links: [{ href: "/admin", label: "Home" }],
    videoUrl: null,
  },
];

/** Only https links and the site's own /videos/ files are shown. */
export function helpVideoUrl(topic: Pick<HelpTopic, "videoUrl">): string | null {
  const value = (topic.videoUrl ?? "").trim();
  if (/^https:\/\/\S+$/i.test(value)) return value;
  return /^\/videos\/[\w.-]+\.(mp4|webm)$/i.test(value) ? value : null;
}

/** True for a video file the page can play inline (not a Loom-style link). */
export function isInlineVideo(url: string): boolean {
  return /\.(mp4|webm)(\?.*)?$/i.test(url);
}

export function helpTopic(id: string): HelpTopic | undefined {
  return HELP_TOPICS.find((t) => t.id === id);
}
