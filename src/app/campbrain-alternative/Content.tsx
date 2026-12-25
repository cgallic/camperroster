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
    "q": "How does CamperRoster compare in price to CampBrain?",
    "a": "CampBrain doesn't publish prices; you get a quote after a demo, so the only way to compare is to put that quote next to ours. CamperRoster publishes its price: $0 setup fees, $0 off-season retainers, and a simple $3 per registered camper, with the first 25 free every camp year."
  },
  {
    "q": "Can we bring over our existing CampBrain records?",
    "a": "Yes. Export your camper and guardian records from CampBrain as Excel or CSV and upload them on the Import a roster page; your families and campers are on file in minutes."
  },
  {
    "q": "Does CamperRoster require a long-term contract?",
    "a": "No. CamperRoster has no long-term contract. You pay only when campers register."
  },
  {
    "q": "Is CamperRoster easy for seasonal college counselors to use?",
    "a": "Yes. The counselor roster (/counselor) works on a phone and shows each cabin's campers, their counselor, arrival status, and buddy requests from current registrations."
  }
];

  return (
    <main className="space-y-16 sm:space-y-24 pb-24 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-10">
      
      {/* 1. HERO SECTION */}
      <section className="text-center space-y-6 max-w-4xl mx-auto">
        <span className="eyebrow-pill bg-forest-100 text-forest-950 border border-forest-300">
          <Sparkles className="w-3.5 h-3.5 text-amber-700" />
          <span>A CAMPBRAIN ALTERNATIVE WITH A PUBLISHED PRICE</span>
        </span>
        
        <h1 className="font-display font-black text-3xl sm:text-5xl lg:text-6xl text-stone-950 tracking-tight leading-[1.1]">
          Replace Quote-Only Pricing with a Modern $0 Off-Season Camp OS.
        </h1>
        
        <p className="text-base sm:text-xl text-stone-600 font-medium max-w-3xl mx-auto leading-relaxed">
          CampBrain doesn't publish prices; you get a quote after a demo. CamperRoster is mobile-first, sets up in 3 minutes, and charges $0 in the winter.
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
            <span>$0 Setup & Onboarding Fees</span>
          </span>
          <span className="flex items-center gap-1.5 text-stone-800">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>$0 Off-Season Monthly Retainer</span>
          </span>
          <span className="flex items-center gap-1.5 text-stone-800">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>Volunteer Reference Tracking</span>
          </span>
        </div>
      </section>

      {/* REAL PRODUCT SCREEN */}
      <section className="max-w-5xl mx-auto space-y-4">
        <ProductShot name="admin" alt="CamperRoster director dashboard with registrations, volunteers and review queue" caption="The director dashboard in the demo camp." />
        <p className="text-center text-sm font-bold">
          <Link href="/demo" className="text-forest-900 underline underline-offset-4 hover:text-forest-700">See every screen in the product tour →</Link>
        </p>
      </section>

      {/* 2. WHAT YOU ARE COMPARING */}
      <section className="space-y-6">
        <div className="max-w-3xl space-y-2">
          <span className="font-mono text-xs font-bold uppercase text-forest-800 tracking-wider">REGISTRATION AND THE CAMP OFFICE</span>
          <h2 className="font-display font-black text-2xl sm:text-4xl text-stone-950">
            Comparing CampBrain and CamperRoster as Office Software
          </h2>
          <p className="text-sm text-stone-600 leading-relaxed">
            CampBrain is registration and camp office software sold through a demo and a quote. If you are weighing it against CamperRoster, the useful comparison is the registrar&apos;s day: how families sign up, how money is collected, how the office keeps track of who still owes what.
          </p>
        </div>
        <div className="overflow-x-auto border-2 border-stone-200 rounded-2xl bg-white">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="bg-stone-100 text-stone-900 font-black">
              <tr>
                <th className="p-4">Office question</th>
                <th className="p-4 text-stone-600">CampBrain</th>
                <th className="p-4 bg-emerald-50 text-emerald-950">CamperRoster</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-200 text-stone-700">
              <tr><td className="p-4 font-bold text-stone-950">What does it cost?</td><td className="p-4">Not published; quoted after a demo</td><td className="p-4 bg-emerald-50/50 font-bold text-emerald-900">$3 per registered camper, first 25 free each camp year</td></tr>
              <tr><td className="p-4 font-bold text-stone-950">Setup fee</td><td className="p-4">Not published</td><td className="p-4 bg-emerald-50/50 font-bold text-emerald-900">None</td></tr>
              <tr><td className="p-4 font-bold text-stone-950">Monthly minimum</td><td className="p-4">Not published</td><td className="p-4 bg-emerald-50/50 font-bold text-emerald-900">None</td></tr>
              <tr><td className="p-4 font-bold text-stone-950">Can we try it before a sales call?</td><td className="p-4">Not stated publicly</td><td className="p-4 bg-emerald-50/50 font-bold text-emerald-900">Open demo camp, plus self-serve signup</td></tr>
              <tr><td className="p-4 font-bold text-stone-950">Moving last year&apos;s roster</td><td className="p-4">Ask in the demo</td><td className="p-4 bg-emerald-50/50 font-bold text-emerald-900">Send a CSV or XLSX; it is brought in during setup</td></tr>
            </tbody>
          </table>
        </div>
        <p className="text-xs text-stone-500">CampBrain&apos;s prices and terms are not public, so the left column says &ldquo;not published&rdquo; rather than guessing. Put their quote next to our price list.</p>
      </section>

      {/* 3. THE REGISTRAR'S SCREENS */}
      <section className="bg-white rounded-3xl p-6 sm:p-12 border-2 border-stone-300 space-y-6">
        <h2 className="font-display font-black text-2xl sm:text-3xl text-stone-950">The screens a registrar lives in</h2>
        <dl className="grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-6">
          <div>
            <dt className="font-display font-black text-base text-stone-950">Registration forms</dt>
            <dd className="text-sm text-stone-700 leading-relaxed mt-1">Edit questions as a draft, preview exactly what a parent sees, then publish. Open and close dates per form, plus private links for families you let in early.</dd>
          </div>
          <div>
            <dt className="font-display font-black text-base text-stone-950">Current Intake</dt>
            <dd className="text-sm text-stone-700 leading-relaxed mt-1">Every new registration and volunteer application as it arrives, with answers that need a second look flagged in red.</dd>
          </div>
          <div>
            <dt className="font-display font-black text-base text-stone-950">Finance</dt>
            <dd className="text-sm text-stone-700 leading-relaxed mt-1">Each family&apos;s total, payment plan, and installments with due dates, paid by card through Stripe. Admins can set a custom total by hand.</dd>
          </div>
          <div>
            <dt className="font-display font-black text-base text-stone-950">Documents</dt>
            <dd className="text-sm text-stone-700 leading-relaxed mt-1">A review queue for uploads and a who-is-missing-what list, sorted with the most behind first.</dd>
          </div>
          <div>
            <dt className="font-display font-black text-base text-stone-950">Reports and family mail</dt>
            <dd className="text-sm text-stone-700 leading-relaxed mt-1">Filter a list, download it as a spreadsheet, or turn it into an email draft that waits for your approval before it sends.</dd>
          </div>
          <div>
            <dt className="font-display font-black text-base text-stone-950">Team access</dt>
            <dd className="text-sm text-stone-700 leading-relaxed mt-1">A registrar role that covers registrations, forms, cabins, and documents but cannot open health records.</dd>
          </div>
        </dl>
      </section>

      {/* 4. QUESTIONS FOR THE CAMPBRAIN DEMO */}
      <section className="max-w-3xl mx-auto space-y-4">
        <h2 className="font-display font-black text-2xl sm:text-3xl text-stone-950">Questions to bring to a CampBrain demo</h2>
        <ul className="space-y-2 text-sm text-stone-700 list-disc pl-5">
          <li>What is the total first-year cost, including setup and training?</li>
          <li>Is there a fee in months when we are not registering anyone?</li>
          <li>How long is the contract, and what does leaving cost?</li>
          <li>Can a parent finish the whole form on a phone?</li>
        </ul>
        <p className="text-sm text-stone-700">
          If your shortlist also includes other quote-based vendors, the <Link href="/campminder-alternative" className="font-bold text-forest-900 underline underline-offset-4">CampMinder alternative</Link> page uses the same approach. For published per-reservation pricing, see the <Link href="/ultracamp-alternative" className="font-bold text-forest-900 underline underline-offset-4">UltraCamp alternative</Link>. Related guide: <Link href="/blog/camp-software-off-season-fees" className="font-bold text-forest-900 underline underline-offset-4">why you pay for camp software in February</Link>.
        </p>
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
          Get a real number before you book a demo.
        </h2>
        <p className="text-sm sm:text-base text-stone-300 max-w-xl mx-auto leading-relaxed">
          Multiply last summer&apos;s registered campers by $3, take off the first 25, and that is your CamperRoster bill. No quote, no contract.
        </p>
        <div className="pt-2 flex flex-col sm:flex-row justify-center gap-3">
          <Link
            href="/pricing"
            className="px-10 py-4 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-stone-950 font-black text-sm shadow-xl active:scale-98 transition-transform"
          >
            Check the Price List →
          </Link>
          <Link
            href="/start"
            className="px-10 py-4 rounded-xl bg-white/10 hover:bg-white/20 text-white font-black text-sm"
          >
            Create Your Camp ($0 Setup)
          </Link>
        </div>
      </section>

    </main>
  );
}
