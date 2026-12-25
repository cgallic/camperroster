"use client";

import { useState } from "react";
import Link from "next/link";
import FaqJsonLd from "@/components/FaqJsonLd";
import TryDemoButton from "@/components/TryDemoButton";
import { ArrowRight, ChevronDown, BookOpen, HeartPulse, Users, UserCheck } from "lucide-react";

const examples = [
  { kids: 18, cost: "$0", math: "Under 25, so nothing is charged" },
  { kids: 25, cost: "$0", math: "All 25 are inside the free allowance" },
  { kids: 60, cost: "$105", math: "(60 − 25) × $3 = $105 for the year" },
  { kids: 120, cost: "$285", math: "(120 − 25) × $3 = $285 for the year" }
];

export default function VbsRegistrationContent() {
  const [openFaq, setOpenFaq] = useState<number | null>(null);

  const faqs = [
    {
      q: "Is there free VBS registration software?",
      a: "CamperRoster is free for the first 25 registered children each camp year (September 1 to August 31). A small VBS under 25 kids pays $0. Past 25, each additional child is $3, with no setup fee and no monthly charge."
    },
    {
      q: "Can parents register more than one child at once?",
      a: "Yes. A parent fills in the guardian details once and adds each sibling to the same family. Families who registered with you before are matched as returning families, so they are not starting from a blank form."
    },
    {
      q: "How do we collect allergy and medication information for VBS?",
      a: "The registration form includes a health profile for each child: allergies, medications and other health details. Your leaders can see who has a food allergy before snack time, and a nurse or first-aid volunteer can log any medication given in the eMAR."
    },
    {
      q: "Can volunteers apply online too?",
      a: "Yes. Volunteers fill in an online application that collects a reference's name, phone and email. Your director or children's ministry lead calls the reference and marks it approved in the dashboard. Clearance documents can be uploaded and tracked for expiry."
    },
    {
      q: "Can families pay a VBS fee or T-shirt cost online?",
      a: "Yes. Families pay by card through Stripe when they register, and larger amounts can be split into a payment plan. Card fees are charged at Stripe's rate, and the church chooses whether the family or the church pays them."
    }
  ];

  return (
    <main className="space-y-16 sm:space-y-24 pb-24 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-10">
      {/* HERO */}
      <section className="text-center space-y-6 max-w-4xl mx-auto">
        <span className="eyebrow-pill bg-amber-100 text-amber-950 border border-amber-300">
          <BookOpen className="w-3.5 h-3.5 text-amber-700" />
          <span>FOR CHURCH CHILDREN&apos;S MINISTRIES</span>
        </span>

        <h1 className="font-display font-black text-3xl sm:text-5xl lg:text-6xl text-stone-950 tracking-tight leading-[1.1]">
          Vacation Bible School registration software for a church week that runs on volunteers.
        </h1>

        <p className="text-base sm:text-xl text-stone-600 font-medium max-w-3xl mx-auto leading-relaxed">
          Online VBS registration that collects what you actually need to keep kids safe: allergies, medications, who can pick them up. Then check them in each morning and keep your volunteer applications in the same place. <b>Free for your first 25 kids each year.</b>
        </p>

        <div className="pt-2 flex flex-col sm:flex-row justify-center items-center gap-3.5">
          <Link
            href="/start"
            className="px-8 py-4 rounded-xl bg-forest-900 hover:bg-forest-950 text-white font-black text-sm flex items-center justify-center gap-2 shadow-xl active:scale-98 transition-transform w-full sm:w-auto"
          >
            <span>Set Up VBS Registration</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
          <TryDemoButton source="vbs_lp_hero" />
        </div>
      </section>

      {/* WHY NOT A SIGN-UP SHEET */}
      <section className="max-w-3xl mx-auto space-y-4">
        <h2 className="font-display font-black text-2xl sm:text-3xl text-stone-950">Why a sign-up form stops being enough</h2>
        <p className="text-sm sm:text-base text-stone-700 leading-relaxed">
          Plenty of churches run VBS registration on a paper sheet in the lobby or a free online form. That works until the Monday morning a volunteer hands a snack to a child with a peanut allergy because the allergy was written on page two of a form nobody printed. Or until a parent you have never met shows up to collect a child and the only record of who is allowed is in someone&apos;s inbox.
        </p>
        <p className="text-sm sm:text-base text-stone-700 leading-relaxed">
          VBS is short, but it puts a lot of other people&apos;s children in your building for a week. The software has three jobs: get the health information in before the first day, get each child checked in when they arrive, and make sure the adults working with them have been through your volunteer process. Everything else is nice to have.
        </p>
      </section>

      {/* THREE JOBS */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="p-6 sm:p-8 rounded-2xl bg-white border-2 border-stone-200 space-y-3">
          <div className="w-11 h-11 rounded-xl bg-rose-50 text-rose-800 flex items-center justify-center"><HeartPulse className="w-5 h-5" /></div>
          <h3 className="font-display font-black text-lg text-stone-950">1. Allergy and health info, before day one</h3>
          <p className="text-sm text-stone-600 leading-relaxed">
            Each child gets a health profile during registration: allergies, medications, and anything else your form asks. Parents can upload documents like a doctor&apos;s note. Before the week starts, pull a list of every child with a food allergy for the kitchen and the snack team. If a child needs medication during the week, whoever is handling first aid logs each dose in the eMAR with the time and who gave it.
          </p>
        </div>
        <div className="p-6 sm:p-8 rounded-2xl bg-white border-2 border-stone-200 space-y-3">
          <div className="w-11 h-11 rounded-xl bg-forest-50 text-forest-800 flex items-center justify-center"><UserCheck className="w-5 h-5" /></div>
          <h3 className="font-display font-black text-lg text-stone-950">2. Check-in at the door</h3>
          <p className="text-sm text-stone-600 leading-relaxed">
            Greeters search a child by name on a phone or tablet and confirm check-in, which records the time. Group children into crews or age groups the same way a camp sets up cabins, with a leader for each group, and each leader sees their own list. Guardians are recorded at registration, so you know who the family listed.
          </p>
        </div>
        <div className="p-6 sm:p-8 rounded-2xl bg-white border-2 border-stone-200 space-y-3">
          <div className="w-11 h-11 rounded-xl bg-amber-50 text-amber-800 flex items-center justify-center"><Users className="w-5 h-5" /></div>
          <h3 className="font-display font-black text-lg text-stone-950">3. Volunteer applications with references</h3>
          <p className="text-sm text-stone-600 leading-relaxed">
            Volunteers apply online. The application collects a reference, and your coordinator calls that reference and marks it approved. Clearances and background check documents are uploaded and tracked, including ones that expire before your week. See <Link href="/camp-volunteer-reference-check-software" className="font-bold text-forest-800 underline">volunteer reference checks</Link>.
          </p>
        </div>
      </section>

      {/* COST */}
      <section className="bg-stone-100 rounded-3xl p-6 sm:p-12 border border-stone-200 space-y-6">
        <div className="max-w-3xl space-y-2">
          <span className="font-mono text-xs font-bold uppercase text-emerald-800 tracking-wider">WHAT IT COSTS YOUR CHURCH</span>
          <h2 className="font-display font-black text-2xl sm:text-4xl text-stone-950">A small VBS pays nothing</h2>
          <p className="text-sm text-stone-600 leading-relaxed">
            The first 25 registered kids each camp year (September 1 to August 31) are free. After that, it is $3 per child. No setup fee, no monthly subscription, and if nobody registers you pay $0.
          </p>
        </div>
        <div className="overflow-x-auto border-2 border-stone-200 rounded-2xl bg-white">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="bg-stone-50 text-stone-900 font-black border-b-2 border-stone-200">
              <tr>
                <th className="p-4">Kids registered</th>
                <th className="p-4">Cost for the year</th>
                <th className="p-4">How it adds up</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-200 text-stone-800">
              {examples.map((row) => (
                <tr key={row.kids}>
                  <td className="p-4 font-bold">{row.kids}</td>
                  <td className="p-4 font-black text-emerald-900">{row.cost}</td>
                  <td className="p-4 text-stone-600">{row.math}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
          Card payments, if you take any, are charged at Stripe&apos;s rate, and you choose whether the family or the church covers that fee. Full details on the <Link href="/pricing" className="font-bold text-forest-800 underline">pricing page</Link>.
        </p>
      </section>

      {/* SETUP */}
      <section className="space-y-6 max-w-3xl mx-auto">
        <h2 className="font-display font-black text-2xl sm:text-3xl text-stone-950">Getting online VBS registration running</h2>
        <ol className="space-y-4 text-sm sm:text-base text-stone-700 leading-relaxed list-decimal pl-5">
          <li><b>Create your portal at /start.</b> Add your VBS dates as a session and set the age groups you take.</li>
          <li><b>Edit the registration form.</b> Keep it short. Guardian details, child details, allergies and medications, a photo permission question if you use photos, and a consent signature.</li>
          <li><b>Import last year&apos;s list if you have one.</b> Upload the spreadsheet as Excel or CSV and families are on file, so returning families are recognized.</li>
          <li><b>Share the link.</b> Put it in the bulletin, the church email and the website. Families register from their phone.</li>
          <li><b>Open volunteer applications.</b> Send the volunteer link to your team so references and clearances are done before the week.</li>
        </ol>
        <p className="text-sm text-stone-600 leading-relaxed">
          Running an overnight camp too? See <Link href="/church-camp-registration-software" className="font-bold text-forest-800 underline">church camp registration software</Link>. Step-by-step help for each screen is in the <Link href="/help" className="font-bold text-forest-800 underline">help center</Link>.
        </p>
      </section>

      {/* FAQ */}
      <section className="space-y-6 max-w-3xl mx-auto">
        <div className="text-center space-y-2">
          <span className="font-mono text-xs font-bold uppercase text-stone-500 tracking-wider">FAQ</span>
          <h2 className="font-display font-black text-2xl sm:text-4xl text-stone-950">VBS registration questions</h2>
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
        <h2 className="font-display font-black text-3xl sm:text-5xl text-white">Open VBS registration this week.</h2>
        <p className="text-sm sm:text-base text-stone-300 max-w-xl mx-auto leading-relaxed">
          Free for your first 25 kids each year, then $3 per child. No setup fee and nothing to pay when registration is closed.
        </p>
        <div className="pt-2 flex flex-col sm:flex-row justify-center gap-3">
          <Link href="/start" className="px-10 py-4 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-stone-950 font-black text-sm shadow-xl active:scale-98 transition-transform">
            Create Your Portal →
          </Link>
          <TryDemoButton source="vbs_lp_footer" className="px-8 py-4 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-sm" />
        </div>
      </section>
    </main>
  );
}
