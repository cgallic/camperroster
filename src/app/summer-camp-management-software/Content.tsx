"use client";

import { useState } from "react";
import Link from "next/link";
import ProductShot from "@/components/ProductShot";
import FaqJsonLd from "@/components/FaqJsonLd";
import {
  Sparkles,
  ArrowRight,
  ChevronDown,
  CheckCircle2,
  XCircle,
  ShieldCheck,
  DollarSign,
  Users,
  PhoneCall,
  Tablet,
  QrCode,
  FileSpreadsheet,
  Clock,
  Zap,
  Lock,
  HeartHandshake
} from "lucide-react";

export default function DeepSeoLandingPage() {
  const [openFaq, setOpenFaq] = useState<number | null>(null);

  const toggleFaq = (idx: number) => {
    setOpenFaq(openFaq === idx ? null : idx);
  };

  const faqs = [
  {
    "q": "What size summer camps is CamperRoster designed for?",
    "a": "Residential, day, and faith-based camps of any size. Pricing is per registered camper, so a 40-camper retreat and a 900-camper summer pay by the same rule."
  },
  {
    "q": "How does the $0 off-season model work?",
    "a": "You pay $0/month during your 7 to 9 off-season months. You only pay $3 per registered camper, and the first 25 campers every camp year are free."
  },
  {
    "q": "Can we bring over our past rosters from spreadsheets or UltraCamp?",
    "a": "Yes, with our help. There is no automatic import yet, so send us your export and we help you move your roster over during setup."
  },
  {
    "q": "How fast can our camp go live on CamperRoster?",
    "a": "You can launch your custom branded camp portal in under 3 minutes at /start with zero onboarding fees."
  }
];

  return (
    <main className="space-y-16 sm:space-y-24 pb-24 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-10">
      
      {/* 1. HERO SECTION */}
      <section className="text-center space-y-6 max-w-4xl mx-auto">
        <span className="eyebrow-pill bg-forest-100 text-forest-950 border border-forest-300">
          <Sparkles className="w-3.5 h-3.5 text-amber-700" />
          <span>THE NEXT-GEN CAMP OPERATING SYSTEM</span>
        </span>
        
        <h1 className="font-display font-black text-3xl sm:text-5xl lg:text-6xl text-stone-950 tracking-tight leading-[1.1]">
          Modern Registration, Health Lodge eMAR, and Operations for Summer Camps.
        </h1>
        
        <p className="text-base sm:text-xl text-stone-600 font-medium max-w-3xl mx-auto leading-relaxed">
          Run registration, cabins, the health lodge, check-in, and the camp store for every session from one login, with $0 software fees in your off-season months.
        </p>

        <div className="pt-2 flex flex-col sm:flex-row justify-center items-center gap-3.5">
          <Link
            href="/start"
            className="px-8 py-4 rounded-xl bg-forest-900 hover:bg-forest-950 text-white font-black text-sm flex items-center justify-center gap-2 shadow-xl active:scale-98 transition-transform w-full sm:w-auto"
          >
            <span>Launch Your Camp ($0 Setup)</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            href="/pricing"
            className="px-6 py-4 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-900 font-bold text-sm flex items-center justify-center w-full sm:w-auto"
          >
            <span>Calculate Your Exact Savings →</span>
          </Link>
        </div>

        <div className="pt-4 flex flex-wrap justify-center items-center gap-6 text-xs font-bold text-stone-500">
          <span className="flex items-center gap-1.5 text-stone-800">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>$0 Off-Season Monthly Retainer</span>
          </span>
          <span className="flex items-center gap-1.5 text-stone-800">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>Volunteer Reference Tracking</span>
          </span>
          <span className="flex items-center gap-1.5 text-stone-800">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>Health Lodge Tablet eMAR & Gate Check-In</span>
          </span>
        </div>
      </section>

      {/* REAL PRODUCT SCREEN */}
      <section className="max-w-5xl mx-auto space-y-4">
        <ProductShot name="admin" alt="CamperRoster director dashboard for a summer camp" caption="The director dashboard in the demo camp." />
        <p className="text-center text-sm font-bold">
          <Link href="/demo" className="text-forest-900 underline underline-offset-4 hover:text-forest-700">See every screen in the product tour →</Link>
        </p>
      </section>

      {/* 2. SESSIONS */}
      <section className="space-y-6">
        <div className="max-w-3xl space-y-2">
          <span className="font-mono text-xs font-bold uppercase text-forest-800 tracking-wider">MULTI-SESSION SUMMERS</span>
          <h2 className="font-display font-black text-2xl sm:text-4xl text-stone-950">
            Summer Camp Management Across Every Session
          </h2>
          <p className="text-sm text-stone-600 leading-relaxed">
            A summer camp is not one event. It is four or eight back-to-back weeks, each with its own dates, its own cabins filling up, and a Sunday turnover in between.
          </p>
        </div>
        <div className="overflow-x-auto border-2 border-stone-200 rounded-2xl bg-white">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="bg-stone-100 text-stone-900 font-black">
              <tr>
                <th className="p-4">Stage of the summer</th>
                <th className="p-4">What the office is doing</th>
                <th className="p-4">Where it happens in CamperRoster</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-200 text-stone-700">
              <tr><td className="p-4 font-bold text-stone-950">January to May</td><td className="p-4">Taking registrations for every session, chasing paperwork</td><td className="p-4">Registration forms, Current Intake, Documents</td></tr>
              <tr><td className="p-4 font-bold text-stone-950">When a week sells out</td><td className="p-4">Holding a line of families for open beds</td><td className="p-4">Cabins &amp; waitlist</td></tr>
              <tr><td className="p-4 font-bold text-stone-950">Two weeks out</td><td className="p-4">Building cabins, pulling the allergy list for the kitchen</td><td className="p-4">Cabin board, Reports &amp; exports</td></tr>
              <tr><td className="p-4 font-bold text-stone-950">Opening Sunday</td><td className="p-4">Checking campers in at the gate</td><td className="p-4">Check-in on any phone or tablet</td></tr>
              <tr><td className="p-4 font-bold text-stone-950">During the week</td><td className="p-4">Giving medications, running the camp store</td><td className="p-4">Medication log, Canteen register</td></tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* 3. CABINS AND WAITLIST */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="p-6 sm:p-8 rounded-3xl bg-forest-50 border-2 border-forest-200 space-y-3">
          <h2 className="font-display font-black text-2xl text-stone-950">Cabins that fill themselves</h2>
          <p className="text-sm text-stone-700 leading-relaxed">
            Add each cabin with its grades, gender, and bed cap. As registrations come in, campers are placed by grade and gender automatically, and the board shows beds left in each cabin. Your job shrinks to the handful of exceptions: a camper who needs to be near the health lodge, or two cousins who asked to be together.
          </p>
        </div>
        <div className="p-6 sm:p-8 rounded-3xl bg-amber-50 border-2 border-amber-200 space-y-3">
          <h2 className="font-display font-black text-2xl text-stone-950">A waitlist you can work from</h2>
          <p className="text-sm text-stone-700 leading-relaxed">
            When a week is full, campers go onto the waitlist instead of a sticky note. When a family cancels, open the waitlist and move the next camper into the open bed.
          </p>
        </div>
      </section>

      {/* 4. GATE, HEALTH LODGE, STORE, REPORTS */}
      <section className="space-y-6">
        <h2 className="font-display font-black text-2xl sm:text-3xl text-stone-950 text-center">The rest of the summer, on the same camper record</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-5 rounded-2xl border border-stone-200 bg-white space-y-2">
            <QrCode className="w-5 h-5 text-forest-800" />
            <b className="block text-sm text-stone-950">Gate check-in</b>
            <p className="text-xs text-stone-600 leading-relaxed">Staff search a camper by name, see their cabin and counselor, and mark them arrived.</p>
          </div>
          <div className="p-5 rounded-2xl border border-stone-200 bg-white space-y-2">
            <Clock className="w-5 h-5 text-forest-800" />
            <b className="block text-sm text-stone-950">Nurse&apos;s medication log</b>
            <p className="text-xs text-stone-600 leading-relaxed">Doses due by time of day, each one stamped with the time and the nurse who gave it.</p>
          </div>
          <div className="p-5 rounded-2xl border border-stone-200 bg-white space-y-2">
            <DollarSign className="w-5 h-5 text-forest-800" />
            <b className="block text-sm text-stone-950">Camp store</b>
            <p className="text-xs text-stone-600 leading-relaxed">Charge snacks to a camper&apos;s canteen wallet. A wallet can&apos;t go below zero.</p>
          </div>
          <div className="p-5 rounded-2xl border border-stone-200 bg-white space-y-2">
            <FileSpreadsheet className="w-5 h-5 text-forest-800" />
            <b className="block text-sm text-stone-950">Reports</b>
            <p className="text-xs text-stone-600 leading-relaxed">Filter any list, like every camper with a food allergy in week three, and download it as a spreadsheet.</p>
          </div>
        </div>
        <p className="text-sm text-stone-600 text-center max-w-3xl mx-auto">
          Moving from another system? Send us your roster as a CSV or XLSX file and it is brought in during setup. There is more on the gate itself on the <Link href="/camp-check-in-software" className="font-bold text-forest-900 underline underline-offset-4">camp check-in software</Link> page.
        </p>
      </section>

      {/* 5. PRICE + RELATED */}
      <section className="bg-white rounded-3xl p-6 sm:p-12 border-2 border-stone-300 space-y-4">
        <h2 className="font-display font-black text-2xl sm:text-3xl text-stone-950">Paying for a summer, not a year</h2>
        <p className="text-sm text-stone-700 leading-relaxed max-w-3xl">
          You pay $3 for each registered camper, and the first 25 each camp year are free. There is no setup fee and no monthly minimum, so the months between sessions and the whole off-season cost nothing.
        </p>
        <ul className="text-sm text-stone-700 space-y-1">
          <li>Comparing vendors? See the <Link href="/ultracamp-alternative" className="font-bold text-forest-900 underline underline-offset-4">UltraCamp alternative</Link> and <Link href="/campminder-alternative" className="font-bold text-forest-900 underline underline-offset-4">CampMinder alternative</Link> pages.</li>
          <li>Related guide: <Link href="/blog/camp-software-off-season-fees" className="font-bold text-forest-900 underline underline-offset-4">why you pay for camp software in February</Link>.</li>
        </ul>
      </section>

      {/* 6. FAQ ACCORDION */}
      <section className="space-y-6 max-w-3xl mx-auto">
        <div className="text-center space-y-2">
          <span className="font-mono text-xs font-bold uppercase text-stone-500 tracking-wider">FAQ</span>
          <h2 className="font-display font-black text-2xl sm:text-4xl text-stone-950">
            Frequently Asked Questions
          </h2>
        </div>

        <div className="space-y-3">
          <FaqJsonLd faqs={faqs} />
          {faqs.map((faq, idx) => (
            <div
              key={idx}
              className="bg-white rounded-2xl border-2 border-stone-200 overflow-hidden shadow-xs"
            >
              <button
                onClick={() => toggleFaq(idx)}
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

      {/* 7. BOTTOM CTA */}
      <section className="bg-forest-950 text-white rounded-3xl p-8 sm:p-14 text-center space-y-6 shadow-2xl border-2 border-emerald-400">
        <h2 className="font-display font-black text-3xl sm:text-5xl text-white">
          Load your sessions before spring registration opens.
        </h2>
        <p className="text-sm sm:text-base text-stone-300 max-w-xl mx-auto leading-relaxed">
          Create the camp, add your weeks and cabins, and publish the form. Card payments are switched on for you; until then families can pay by check.
        </p>
        <div className="pt-2 flex flex-col sm:flex-row justify-center gap-3">
          <Link
            href="/start"
            className="px-10 py-4 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-stone-950 font-black text-sm shadow-xl active:scale-98 transition-transform"
          >
            Set Up Your Summer ($0 Setup) →
          </Link>
        </div>
      </section>

    </main>
  );
}
