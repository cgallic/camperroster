import type { Article } from "./types";

const article: Article = {
  slug: "camp-management-software-pricing",
  title: "Camp Management Software Pricing in 2027: What Each Vendor Publishes",
  metaTitle: "Camp Management Software Pricing in 2027",
  description:
    "Which camp software vendors publish their prices, what those prices are, what \"custom pricing\" means for a small camp, and how to work out the cost at your camper count.",
  published: "2026-12-22",
  category: "Buying Guide",
  readMinutes: 7,
  related: [
    { href: "/pricing", label: "CamperRoster pricing" },
    { href: "/blog/camp-software-off-season-fees", label: "Why you pay for camp software in February" },
    { href: "/ultracamp-alternative", label: "Compared with UltraCamp" },
    { href: "/free-camp-registration-software", label: "Free camp registration software for small camps" }
  ],
  body: [
    {
      type: "p",
      text: "If you are pricing camp software for next summer, the first thing you will notice is that most vendors do not tell you what it costs. Some publish a number. Many publish a starting price. Several publish nothing and ask you to book a call. This page collects what each vendor actually puts on its website, so you can tell which conversations to have and what to ask in them."
    },
    {
      type: "callout",
      title: "How to read this table",
      text: "These are the prices each vendor publishes as of December 2026. Vendors change prices, and a \"from\" price is the entry point, not what a camp your size will pay. Confirm current terms with each vendor before you budget."
    },
    { type: "h2", text: "Published camp software prices" },
    {
      type: "table",
      head: ["Vendor", "What they publish", "Pricing model"],
      rows: [
        ["CamperRoster", "$3 per registered camper; first 25 campers free each camp year; no setup fee; no monthly minimum", "Per camper"],
        ["UltraCamp", "$299 setup, $4 per reservation, $1,200 yearly minimum, no monthly fee", "Setup plus per reservation, with a minimum"],
        ["CampSite", "From $249 per month", "Monthly subscription"],
        ["CampDoc", "From $355 per month", "Monthly subscription"],
        ["Regpack", "$400 to $600 per month", "Monthly subscription"],
        ["CampMinder", "No published price", "Quote"],
        ["CampBrain", "No published price", "Quote"],
        ["CircuiTree", "No published price", "Quote"]
      ]
    },
    {
      type: "p",
      text: "Card processing is not included in any of these numbers. Every vendor that takes payments charges a processing rate on top, and some add their own percentage. Ask about it separately, because on tuition payments it can be larger than the software fee."
    },
    { type: "h2", text: "What \"custom pricing\" means" },
    {
      type: "p",
      text: "When a vendor says \"contact us for pricing,\" it usually means the price depends on things they want to learn on a call: your camper count, how many sessions you run, which modules you want, and how much setup help you need. That is not a trick. Larger systems do have more moving parts, and a 900-camper camp with a year-round office is a different customer from a 60-camper church camp."
    },
    {
      type: "p",
      text: "For a small camp, though, it creates three practical problems:"
    },
    {
      type: "ul",
      items: [
        "**You cannot compare before you commit time.** Every quote costs you a demo, a follow-up and some back-and-forth before you have a number to put next to anything else.",
        "**Your board wants a number first.** Many church and nonprofit boards approve a budget line before anyone talks to a vendor. \"We will know after the call\" is hard to bring to a meeting.",
        "**Quotes are hard to line up.** One quote is an annual license, another is monthly, a third has an implementation fee. Unless you convert them to the same unit, they look closer or further apart than they are."
      ]
    },
    {
      type: "p",
      text: "If you do request quotes, ask each vendor for the same four things in writing: the recurring fee and how many months a year it bills, any per-camper or per-reservation fee, any one-time setup or import fee, and any fee added to parent payments."
    },
    { type: "h2", text: "Working out the cost at your size" },
    {
      type: "p",
      text: "The only fair comparison is total cost for one year at your real camper count. Here is the arithmetic for a camp with **120 campers**, using only the published numbers above."
    },
    {
      type: "table",
      head: ["Vendor", "Arithmetic", "First-year software cost"],
      rows: [
        ["CamperRoster", "(120 − 25) × $3", "$285"],
        ["UltraCamp", "$299 setup + 120 × $4 = $480 in fees, raised to the $1,200 minimum", "$1,499 ($1,200 in later years)"],
        ["CampSite", "$249 × 12 months, at the starting price", "$2,988 or more"],
        ["CampDoc", "$355 × 12 months, at the starting price", "$4,260 or more"],
        ["Regpack", "$400 to $600 × 12 months", "$4,800 to $7,200"]
      ]
    },
    {
      type: "p",
      text: "Two notes on that table. First, the monthly vendors are shown at twelve months, because a monthly subscription usually bills through the off-season too. If a vendor lets you pause in winter, ask for that in writing and recalculate. Second, the \"from\" prices are floors. Your quote may be higher depending on what you need."
    },
    {
      type: "p",
      text: "To redo this for your camp, swap 120 for your expected camper count. For per-camper pricing, subtract the free allowance and multiply. For minimums, check whether your count clears the minimum or not. For monthly pricing, multiply by the months you are billed, not the months you run camp. Our article on [off-season fees](/blog/camp-software-off-season-fees) walks through that last step in more detail."
    },
    { type: "h2", text: "What the price should include" },
    {
      type: "p",
      text: "A lower price is only lower if it covers the jobs you need done. Before you compare, list what you actually use on a normal camp week. For most small camps that is registration forms, health forms and medication tracking, cabin assignments, check-in, payments, and volunteer paperwork. Then ask each vendor which of those are in the price you were given and which cost extra."
    },
    {
      type: "p",
      text: "At CamperRoster there is one plan. Registration, health profiles and the nurse's eMAR, cabins and the waitlist, gate check-in, the canteen, volunteer applications and document uploads are all in the $3 per camper. The full breakdown is on the [pricing page](/pricing)."
    },
    {
      type: "faq",
      items: [
        {
          q: "How much does camp management software cost?",
          a: "It depends on the vendor and your size. Published prices range from per-camper pricing (CamperRoster at $3 per camper after the first 25 free each year) to monthly subscriptions starting around $249 to $600 a month. Several larger vendors, including CampMinder, CampBrain and CircuiTree, publish no prices and quote each camp."
        },
        {
          q: "Is there camp software with no monthly fee?",
          a: "Yes. CamperRoster has no monthly fee or minimum and charges per registered camper. UltraCamp also has no monthly fee but has a $299 setup fee and a $1,200 yearly minimum in reservation fees."
        },
        {
          q: "Why don't some camp software companies publish prices?",
          a: "Vendors that sell to a wide range of camp sizes often price by quote because camper count, modules and setup needs vary a lot. It is a normal practice, but it means you need a call before you can compare."
        },
        {
          q: "Does camp software pricing include credit card fees?",
          a: "Usually not. Card processing is charged separately by the payment processor, and some platforms add their own percentage on top. Ask each vendor for their processing rate and any added fee."
        }
      ]
    },
    {
      type: "cta",
      title: "See the price before the call",
      text: "CamperRoster is $3 per registered camper, first 25 free each camp year, no setup fee and no monthly minimum.",
      href: "/pricing",
      label: "See pricing"
    }
  ]
};

export default article;
