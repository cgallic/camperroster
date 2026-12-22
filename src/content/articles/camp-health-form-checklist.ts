import type { Article } from "./types";

const article: Article = {
  slug: "camp-health-form-checklist",
  title: "What to Put on a Camp Health Form (Checklist)",
  metaTitle: "Camp Health Form Checklist: What to Include",
  description:
    "A field-by-field checklist for a camp health form: allergies, epinephrine, medications with dose and time, dietary needs, insurance, emergency contacts, physician, immunizations and signatures.",
  published: "2026-12-22",
  category: "Health Lodge",
  readMinutes: 6,
  related: [
    { href: "/camp-health-records-software", label: "Camp health records software" },
    { href: "/blog/camp-medication-administration-record", label: "The camp medication administration record" },
    { href: "/camp-check-in-software", label: "Camp check-in software for arrival day" }
  ],
  body: [
    {
      type: "p",
      text: "A camp health form has one job: give the person caring for a child at 2 a.m. what they need to know without calling home first. Most forms either ask too little (a single \"any health concerns?\" box) or too much (four pages nobody reads). This checklist covers the fields that a camp nurse or first-aid volunteer actually uses, grouped in the order they tend to matter."
    },
    {
      type: "callout",
      title: "Check your own requirements",
      text: "This is a practical starting point, not legal or medical advice. Your state, your insurer, your denomination or your accrediting body may require specific wording or fields. Have your camp nurse or medical advisor review the final form."
    },
    { type: "h2", text: "1. Allergies" },
    {
      type: "p",
      text: "Put allergies first. They are the field most likely to matter in the first hour of camp, at the first snack."
    },
    {
      type: "ul",
      items: [
        "**Allergen**, one per line: food, medication, insect sting, latex, environmental.",
        "**Reaction**: what happens, in the parent's words (hives, swelling, trouble breathing).",
        "**Severity**: mild, moderate, or life-threatening.",
        "**Treatment plan**: what to do and when to call 911. Ask parents to upload an allergy action plan from their doctor if they have one."
      ]
    },
    { type: "h2", text: "2. Epinephrine and emergency medication" },
    {
      type: "p",
      text: "Ask this as its own question, not buried in the medication list. Staff need to know at a glance which campers carry emergency medication."
    },
    {
      type: "ul",
      items: [
        "Does the camper need an epinephrine auto-injector? Yes or no.",
        "How many is the family sending, and where should it be kept (with the camper, with the counselor, in the health lodge)?",
        "Any other rescue medication: inhaler, seizure medication, glucagon.",
        "Can the camper carry and use it themselves?"
      ]
    },
    { type: "h2", text: "3. Daily medications" },
    {
      type: "p",
      text: "This is the section nurses complain about most, because \"Zyrtec\" with no dose or time is not something you can give. Ask for each medication separately."
    },
    {
      type: "table",
      head: ["Field", "Why it matters"],
      rows: [
        ["Medication name", "Brand or generic, as written on the label"],
        ["Dose", "Amount per dose, e.g. 10 mg or 1 tablet"],
        ["Route", "By mouth, inhaled, topical, injection"],
        ["Times each day", "Breakfast, lunch, dinner, bedtime, or a clock time"],
        ["Reason", "What it is for, so staff know what to watch for"],
        ["Prescribed or over the counter", "Many camps handle the two differently"],
        ["Start and end dates", "For short courses such as antibiotics"]
      ]
    },
    {
      type: "p",
      text: "Also ask about as-needed medications the camp keeps on hand (pain relievers, antihistamines, anti-itch cream) with a yes or no for each, so the nurse is not guessing about consent."
    },
    { type: "h2", text: "4. Dietary needs" },
    {
      type: "ul",
      items: [
        "Medical diets: celiac, diabetes, other conditions that affect meals.",
        "Food allergies again, cross-referenced from section 1, so the kitchen list is complete.",
        "Religious or personal diets: vegetarian, no pork, and similar.",
        "Anything about eating the kitchen should know, such as a camper who needs to eat at set times."
      ]
    },
    { type: "h2", text: "5. Health history" },
    {
      type: "ul",
      items: [
        "Ongoing conditions: asthma, diabetes, seizures, heart conditions.",
        "Recent surgery, injury or illness, and any activity limits that follow.",
        "Behavioral, emotional or sleep needs the counselor should know about, such as bedwetting or homesickness history. Keep this optional and respectful.",
        "Date of last tetanus shot and the immunization record date. Many camps ask parents to upload the record itself."
      ]
    },
    { type: "h2", text: "6. Insurance" },
    {
      type: "ul",
      items: [
        "Insurance company name.",
        "Policyholder's name.",
        "Policy or member number and group number.",
        "A photo of the front and back of the insurance card. This is faster for an urgent care desk than typed numbers."
      ]
    },
    { type: "h2", text: "7. Emergency contacts and physician" },
    {
      type: "ul",
      items: [
        "Two emergency contacts besides the parent, with relationship and phone numbers.",
        "Who is allowed to pick the camper up, if different.",
        "Family physician or pediatrician: name, practice and phone number.",
        "Preferred hospital, if the family has one near camp."
      ]
    },
    { type: "h2", text: "8. Consent and signatures" },
    {
      type: "ul",
      items: [
        "Consent for camp staff to give the listed medications.",
        "Consent for as-needed medications, item by item.",
        "Consent to seek emergency treatment if the parent cannot be reached.",
        "A statement that the information is accurate, with the parent's signature and the date.",
        "Use your own counsel's wording for consent language. Templates vary by state and organization."
      ]
    },
    { type: "h2", text: "Collecting it online so it reaches the nurse" },
    {
      type: "p",
      text: "Paper health forms have a predictable problem. The information is collected in spring, filed in a binder, and re-typed by a volunteer in June. Every re-typing is a chance to drop a decimal point or a peanut allergy."
    },
    {
      type: "p",
      text: "Collecting the form as part of online registration fixes most of that. In CamperRoster, the health profile is a page of the registration form. Parents enter allergies and medications once, upload the insurance card and immunization record, and sign on screen. The nurse sees each camper's health profile on their own screen, and medication orders go into the eMAR with dose, route and times, so the dose list for each meal is ready before campers arrive. You can also pull a list of every camper with a food allergy for the kitchen. More on that in [camp health records software](/camp-health-records-software), and on logging doses in our article on the [medication administration record](/blog/camp-medication-administration-record)."
    },
    {
      type: "p",
      text: "Returning families are matched when they register again, so parents review last year's answers instead of typing everything from scratch. Ask them to confirm each section anyway; medications change more than people expect."
    },
    {
      type: "faq",
      items: [
        {
          q: "What should be on a camp health form?",
          a: "At minimum: allergies with reactions and treatment, epinephrine and other emergency medication, daily medications with dose, route and times, dietary needs, health history, insurance details, emergency contacts, the family physician, immunization date, and signed consent for treatment and medication."
        },
        {
          q: "Should a camp health form ask for medication times?",
          a: "Yes. A medication name without a dose and time cannot be given safely. Ask for the dose, the route, and the times each day for every medication, and whether it is prescribed or over the counter."
        },
        {
          q: "Can parents fill out the camp health form online?",
          a: "Yes. Many camps now collect the health form as part of online registration so the information goes straight to the nurse without being re-typed. Parents can also upload documents such as insurance cards and immunization records."
        },
        {
          q: "Who should review our camp health form?",
          a: "Your camp nurse or medical advisor, and your organization's legal counsel for the consent wording. Requirements differ by state, insurer and accrediting body."
        }
      ]
    },
    {
      type: "cta",
      title: "Put the health form inside registration",
      text: "Health profiles, document uploads and the nurse's eMAR are included in CamperRoster at $3 per camper, first 25 free each camp year.",
      href: "/camp-health-records-software",
      label: "See health records"
    }
  ]
};

export default article;
