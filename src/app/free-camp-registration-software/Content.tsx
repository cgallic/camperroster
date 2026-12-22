"use client";

import { useState } from "react";
import Link from "next/link";
import FaqJsonLd from "@/components/FaqJsonLd";
import TryDemoButton from "@/components/TryDemoButton";
import { ArrowRight, ChevronDown, BadgeDollarSign, Check } from "lucide-react";

// CamperRoster: (campers - 25) x $3, never below $0.
// UltraCamp published model: $299 one-time setup (first year only) plus $4 per
// reservation with a $1,200 annual minimum in reservation fees. One reservation
// per camper assumed.
const rows = [
  { campers: 25, cr: "$0", crMath: "All 25 free", ucFirst: "$1,499", ucLater: "$1,200", ucMath: "$100 in fees, raised to the $1,200 minimum" },
  { campers: 40, cr: "$45", crMath: "15 × $3", ucFirst: "$1,499", ucLater: "$1,200", ucMath: "$160 in fees, raised to the $1,200 minimum" },
  { campers: 80, cr: "$165", crMath: "55 × $3", ucFirst: "$1,499", ucLater: "$1,200", ucMath: "$320 in fees, raised to the $1,200 minimum" },
  { campers: 150, cr: "$375", crMath: "125 × $3", ucFirst: "$1,499", ucLater: "$1,200", ucMath: "$600 in fees, raised to the $1,200 minimum" }
];

const included = [
  "Multi-page online registration form with a family portal",
  "Guardians and siblings on one family account; returning families matched",
  "Health profiles with allergies and medications, plus an eMAR for the nurse",
  "Cabin assignment with auto-placement and a waitlist",
  "Gate check-in on any phone or tablet",
  "Cashless canteen with camper balances",
  "Volunteer and staff applications with reference checks",
  "Document uploads, help moving your roster over during setup, Stripe payments and payment plans"
];

export default function FreeCampRegistrationContent() {
  const [openFaq, setOpenFaq] = useState<number | null>(null);

  const faqs = [
    {
      q: "Is CamperRoster really free camp registration software?",
      a: "It is free for your first 25 registered campers each camp year, which runs September 1 to August 31. A camp with 25 or fewer campers pays nothing for the software. Past 25, each camper is $3. We would rather say that plainly than call it free and surprise you later."
    },
    {
      q: "Are features held back on the free part?",
      a: "No. There is one plan. A camp with 12 campers gets the same registration forms, health records, eMAR, cabins, check-in, canteen and volunteer applications as a camp with 300."
    },
    {
      q: "What about card processing fees?",
      a: "Card payments are processed by Stripe at Stripe's rate. That fee is separate from the $3 per camper, and your camp chooses whether the family pays it at checkout or the camp absorbs it."
    },
    {
      q: "What happens in a year we don't run camp?",
      a: "You pay $0. There is no monthly minimum and no off-season subscription, so a year with no registrations costs nothing."
    },
    {
      q: "Is this good camp software for small camps with no office staff?",
      a: "That is who it is built for. You can set up your camp yourself at /start, the help center walks through each screen, and the demo camp lets you try everything before you share a registration link."
    }
  ];

  return (
    <main className="space-y-16 sm:space-y-24 pb-24 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-10">
      {/* HERO */}
      <section className="text-center space-y-6 max-w-4xl mx-auto">
        <span className="eyebrow-pill bg-emerald-100 text-emerald-950 border border-emerald-300">
          <BadgeDollarSign className="w-3.5 h-3.5 text-emerald-700" />
          <span>FIRST 25 CAMPERS FREE, EVERY CAMP YEAR</span>
        </span>

        <h1 className="font-display font-black text-3xl sm:text-5xl lg:text-6xl text-stone-950 tracking-tight leading-[1.1]">
          Free camp registration software, with the fine print on the front.
        </h1>

        <p className="text-base sm:text-xl text-stone-600 font-medium max-w-3xl mx-auto leading-relaxed">
          CamperRoster is free for your first 25 campers each camp year. After that it is $3 per registered camper. No setup fee, no monthly minimum, and $0 in any year nobody registers. If you run a small camp, that may be the whole story.
        </p>

        <div className="pt-2 flex flex-col sm:flex-row justify-center items-center gap-3.5">
          <Link
            href="/start"
            className="px-8 py-4 rounded-xl bg-forest-900 hover:bg-forest-950 text-white font-black text-sm flex items-center justify-center gap-2 shadow-xl active:scale-98 transition-transform w-full sm:w-auto"
          >
            <span>Start Free</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
          <TryDemoButton source="free_lp_hero" />
        </div>
      </section>

      {/* WHAT FREE USUALLY MEANS */}
      <section className="max-w-3xl mx-auto space-y-4">
        <h2 className="font-display font-black text-2xl sm:text-3xl text-stone-950">What &quot;free&quot; usually means in camp software</h2>
        <p className="text-sm sm:text-base text-stone-700 leading-relaxed">
          When a camp director searches for free camp registration software, the results tend to fall into three groups. There are general form builders, which are free but were never meant to hold a medication list or a cabin roster. There are free trials, which end after a few weeks, often right around the time registration gets busy. And there are tools that are free to the camp because they add a fee to every parent&apos;s payment.
        </p>
        <p className="text-sm sm:text-base text-stone-700 leading-relaxed">
          None of those are wrong, but none are free in the way a 30-camper church camp needs. CamperRoster&apos;s free allowance is not a trial and does not expire. Each camp year, the first 25 campers cost nothing. A camp that stays at 25 or below never gets a software bill.
        </p>
      </section>

      {/* COST TABLE */}
      <section className="space-y-6">
        <div className="text-center max-w-3xl mx-auto space-y-2">
          <span className="font-mono text-xs font-bold uppercase text-emerald-800 tracking-wider">WORKED OUT AT FOUR CAMP SIZES</span>
          <h2 className="font-display font-black text-2xl sm:text-4xl text-stone-950">What you would pay for a year</h2>
          <p className="text-xs sm:text-sm text-stone-600 font-medium">
            Compared with UltraCamp&apos;s published pricing: a $299 setup fee in the first year, then $4 per reservation with a $1,200 yearly minimum in reservation fees. We assume one reservation per camper. Card processing is extra for both.
          </p>
        </div>

        <div className="overflow-x-auto border-2 border-stone-200 rounded-3xl bg-white shadow-xl">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="bg-stone-100 text-stone-900 font-black border-b-2 border-stone-200">
              <tr>
                <th className="p-4 sm:p-5">Campers</th>
                <th className="p-4 sm:p-5 bg-emerald-50 text-emerald-950">CamperRoster, any year</th>
                <th className="p-4 sm:p-5 text-stone-600">UltraCamp, first year</th>
                <th className="p-4 sm:p-5 text-stone-600">UltraCamp, later years</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-200 text-stone-800">
              {rows.map((r) => (
                <tr key={r.campers}>
                  <td className="p-4 sm:p-5 font-black">{r.campers}</td>
                  <td className="p-4 sm:p-5 bg-emerald-50/50">
                    <span className="font-black text-emerald-900">{r.cr}</span>
                    <span className="block text-xs text-stone-500">{r.crMath}</span>
                  </td>
                  <td className="p-4 sm:p-5">
                    <span className="font-bold">{r.ucFirst}</span>
                    <span className="block text-xs text-stone-500">$299 setup + {r.ucMath}</span>
                  </td>
                  <td className="p-4 sm:p-5 font-bold">{r.ucLater}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="text-xs sm:text-sm text-stone-600 max-w-3xl mx-auto">
          At these sizes UltraCamp&apos;s minimum is what you pay; the per-reservation fee only matters above 300 reservations a year. UltraCamp&apos;s prices are from its published pricing and may change, so confirm them before you decide. More detail in our <Link href="/ultracamp-alternative" className="font-bold text-forest-800 underline">UltraCamp comparison</Link> and on the <Link href="/pricing" className="font-bold text-forest-800 underline">pricing page</Link>.
        </p>
      </section>

      {/* HOW THE CAMP YEAR COUNTS */}
      <section className="max-w-3xl mx-auto space-y-4">
        <h2 className="font-display font-black text-2xl sm:text-3xl text-stone-950">How the 25 free campers are counted</h2>
        <p className="text-sm sm:text-base text-stone-700 leading-relaxed">
          The count runs by camp year, September 1 through August 31, so one summer season sits inside one camp year. Each camper registered for your camp in that window counts toward the total. The first 25 are free. Camper 26 is the first one that costs $3.
        </p>
        <p className="text-sm sm:text-base text-stone-700 leading-relaxed">
          On September 1 the count starts over and the next 25 are free again. There is no setup fee to pay back, and nothing is billed in the months you are not registering anyone. If your camp takes a year off, that year costs $0. To budget, take your expected campers, subtract 25, and multiply by 3.
        </p>
      </section>

      {/* INCLUDED */}
      <section className="bg-stone-100 rounded-3xl p-6 sm:p-12 border border-stone-200 space-y-6">
        <div className="max-w-3xl space-y-2">
          <span className="font-mono text-xs font-bold uppercase text-forest-800 tracking-wider">ONE PLAN</span>
          <h2 className="font-display font-black text-2xl sm:text-4xl text-stone-950">The free campers get the whole system</h2>
          <p className="text-sm text-stone-600 leading-relaxed">
            There is no stripped-down free tier. Your first camper and your two-hundredth use the same software.
          </p>
        </div>
        <ul className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {included.map((item) => (
            <li key={item} className="flex items-start gap-3 bg-white rounded-xl border border-stone-200 p-4 text-sm text-stone-800">
              <Check className="w-4 h-4 mt-0.5 text-emerald-700 shrink-0" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </section>

      {/* HONEST LIMITS */}
      <section className="max-w-3xl mx-auto space-y-4">
        <h2 className="font-display font-black text-2xl sm:text-3xl text-stone-950">When this is not the cheapest option</h2>
        <p className="text-sm sm:text-base text-stone-700 leading-relaxed">
          If your camp has 15 kids, a paper form and a binder cost nothing too. Software starts to pay off when you are re-typing allergy lists, chasing missing forms by text, or sorting cabins on a whiteboard. If those jobs take a volunteer a full weekend, the first 25 free campers cover a lot of small camps entirely.
        </p>
        <p className="text-sm sm:text-base text-stone-700 leading-relaxed">
          For larger camps, the $3 per camper keeps adding up as you grow. At 450 campers that is $1,275 a year. Compare that honestly against any flat-fee quote you have, and count every month you would be billed, not just the summer.
        </p>
      </section>

      {/* FAQ */}
      <section className="space-y-6 max-w-3xl mx-auto">
        <div className="text-center space-y-2">
          <span className="font-mono text-xs font-bold uppercase text-stone-500 tracking-wider">FAQ</span>
          <h2 className="font-display font-black text-2xl sm:text-4xl text-stone-950">Questions about free camp software</h2>
        </div>
        <div className="space-y-3">
          <FaqJsonLd faqs={faqs} />
          {faqs.map((faq, idx) => (
            <div key={idx} className="bg-white rounded-2xl border-2 border-stone-200 overflow-hidden shadow-xs">
              <button
                onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                className="w-full p-5 text-left font-black text-sm sm:text-base text-stone-900 flex items-center justify-between gap-4 hover:bg-stone-50 transition-colors cursor-pointer"
              >
                <span>{faq.q}</span>
                <ChevronDown className={`w-5 h-5 text-stone-500 transition-transform ${openFaq === idx ? "rotate-180" : ""}`} />
              </button>
              <div hidden={openFaq !== idx} className="p-5 pt-0 text-xs sm:text-sm text-stone-600 font-medium leading-relaxed border-t border-stone-100">
                {faq.a}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="bg-forest-950 text-white rounded-3xl p-8 sm:p-14 text-center space-y-6 shadow-2xl border-2 border-emerald-400">
        <h2 className="font-display font-black text-3xl sm:text-5xl text-white">Set up your camp for $0.</h2>
        <p className="text-sm sm:text-base text-stone-300 max-w-xl mx-auto leading-relaxed">
          First 25 campers free every camp year, then $3 each. No setup fee and no monthly minimum.
        </p>
        <div className="pt-2 flex flex-col sm:flex-row justify-center gap-3">
          <Link href="/start" className="px-10 py-4 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-stone-950 font-black text-sm shadow-xl active:scale-98 transition-transform">
            Create Your Camp Portal →
          </Link>
          <Link href="/pricing" className="px-8 py-4 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-sm">
            See Pricing Details
          </Link>
        </div>
      </section>
    </main>
  );
}
