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
    "q": "Who can see camper health records in CamperRoster?",
    "a": "Only the Health Lodge staff you assign. Row-level security in the database keeps medical files away from counselors, canteen staff, and other camps."
  },
  {
    "q": "How much does a camp save by replacing CampDoc?",
    "a": "CampDoc starts at $355 a month. CamperRoster includes health records in its flat $3 per-camper fee (first 25 campers free each camp year (September to August)), so there is no second subscription to pay."
  },
  {
    "q": "Can parents upload PDF physical forms and immunization cards?",
    "a": "Yes. Parents can upload PDFs or snap photos from their phone camera directly in the 5-step registration wizard."
  },
  {
    "q": "Does the Health Lodge eMAR work without an internet connection?",
    "a": "No. The eMAR needs an internet connection. It works over camp Wi-Fi or a phone hotspot, so make sure the health cabin has a signal."
  }
];

  return (
    <main className="space-y-16 sm:space-y-24 pb-24 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-10">
      
      {/* 1. HERO SECTION */}
      <section className="text-center space-y-6 max-w-4xl mx-auto">
        <span className="eyebrow-pill bg-forest-100 text-forest-950 border border-forest-300">
          <Sparkles className="w-3.5 h-3.5 text-amber-700" />
          <span>THE NATIVE CAMPDOC ALTERNATIVE</span>
        </span>
        
        <h1 className="font-display font-black text-3xl sm:text-5xl lg:text-6xl text-stone-950 tracking-tight leading-[1.1]">
          Built-in Health Lodge eMAR. Zero Parent Upsells. Zero Double Logins.
        </h1>
        
        <p className="text-base sm:text-xl text-stone-600 font-medium max-w-3xl mx-auto leading-relaxed">
          CampDoc starts at $355 a month, forces parents to create a second account, and pushes travel insurance ads. CamperRoster includes a Health Lodge eMAR built directly into your registration.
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
            <span>100% Ad-Free Parent Experience</span>
          </span>
          <span className="flex items-center gap-1.5 text-stone-800">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>Shareable Registration Links</span>
          </span>
          <span className="flex items-center gap-1.5 text-stone-800">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>Built-In Health Lodge eMAR</span>
          </span>
        </div>
      </section>

      {/* REAL PRODUCT SCREEN */}
      <section className="max-w-5xl mx-auto space-y-4">
        <ProductShot name="emar" alt="CamperRoster Health Lodge medication log with doses by meal time" caption="The built-in Health Lodge medication log, filled with the demo camp." />
        <p className="text-center text-sm font-bold">
          <Link href="/demo" className="text-forest-900 underline underline-offset-4 hover:text-forest-700">See every screen in the product tour →</Link>
        </p>
      </section>

      {/* 2. HEALTH LODGE COMPARISON */}
      <section className="space-y-6">
        <div className="max-w-3xl space-y-2">
          <span className="font-mono text-xs font-bold uppercase text-forest-800 tracking-wider">HEALTH AND MEDICAL RECORDS</span>
          <h2 className="font-display font-black text-2xl sm:text-4xl text-stone-950">
            CampDoc vs CamperRoster for the Health Lodge
          </h2>
          <p className="text-sm text-stone-600 leading-relaxed">
            CampDoc is a dedicated camp health records system, and camps usually run it next to separate registration software. CamperRoster keeps health profiles and the medication log on the same camper record as registration. This comparison is only about the nurse&apos;s side.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="p-6 rounded-2xl border-2 border-stone-200 bg-stone-50 space-y-3">
            <h3 className="font-display font-black text-lg text-stone-950">CampDoc</h3>
            <ul className="space-y-2 text-sm text-stone-700">
              <li>Published pricing from $355 a month.</li>
              <li>A separate system from your registration software, so families keep a second account for health forms.</li>
              <li>Built for health records first; the rest of camp lives elsewhere.</li>
            </ul>
          </div>
          <div className="p-6 rounded-2xl border-2 border-emerald-300 bg-emerald-50 space-y-3">
            <h3 className="font-display font-black text-lg text-stone-950">CamperRoster</h3>
            <ul className="space-y-2 text-sm text-stone-700">
              <li>Health records included in $3 per registered camper, first 25 free each camp year. No monthly minimum.</li>
              <li>Allergies, medications, and uploads are collected in the registration form parents already fill in.</li>
              <li>The nurse&apos;s medication log reads the same camper record the gate and cabins use.</li>
            </ul>
          </div>
        </div>
      </section>

      {/* 3. THE NURSE'S DAY */}
      <section className="bg-white rounded-3xl p-6 sm:p-12 border-2 border-stone-300 space-y-6">
        <h2 className="font-display font-black text-2xl sm:text-3xl text-stone-950">What the camp nurse actually does in CamperRoster</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="space-y-2">
            <Tablet className="w-6 h-6 text-forest-800" />
            <h3 className="font-display font-black text-base text-stone-950">Enter each order once</h3>
            <p className="text-sm text-stone-700 leading-relaxed">Medication, dose, route, the times each day, start and end dates, and whether it is prescribed or parent-supplied over the counter.</p>
          </div>
          <div className="space-y-2">
            <Clock className="w-6 h-6 text-forest-800" />
            <h3 className="font-display font-black text-base text-stone-950">Work from the due list</h3>
            <p className="text-sm text-stone-700 leading-relaxed">At each med pass the log lists what is due by time of day. Tapping a dose stamps it with the time and the nurse who gave it.</p>
          </div>
          <div className="space-y-2">
            <Lock className="w-6 h-6 text-forest-800" />
            <h3 className="font-display font-black text-base text-stone-950">Keep it to the health staff</h3>
            <p className="text-sm text-stone-700 leading-relaxed">Only directors and nurses can open the medication screens. Counselors and registrars cannot see health records.</p>
          </div>
        </div>
        <p className="text-xs text-stone-500">The medication log needs an internet connection; camp Wi-Fi or a phone hotspot in the health lodge is enough.</p>
      </section>

      {/* 4. PAPERWORK INTAKE */}
      <section className="grid grid-cols-1 md:grid-cols-[1fr_1fr] gap-8 items-start">
        <div className="space-y-3">
          <h2 className="font-display font-black text-2xl sm:text-3xl text-stone-950">Physicals, insurance cards, and flagged answers</h2>
          <p className="text-sm text-stone-700 leading-relaxed">
            Parents upload a physical form or a photo of an insurance card during registration. Staff approve each upload or send it back with a reason, and a returning family can keep last year&apos;s insurance card for this season.
          </p>
          <p className="text-sm text-stone-700 leading-relaxed">
            A form answer such as a severe allergy is flagged for review the moment the registration arrives, and you can require a document only when an answer calls for it, like an inhaler plan for a camper who reports asthma.
          </p>
        </div>
        <div className="p-6 rounded-2xl bg-amber-50 border-2 border-amber-200 space-y-2 text-sm text-stone-800">
          <b className="block text-stone-950">Related reading</b>
          <p>Related guide: <Link href="/blog/camp-medication-administration-record" className="font-bold text-forest-900 underline underline-offset-4">what belongs on a camp medication administration record</Link>.</p>
          <p>The full health feature set is on <Link href="/camp-health-records-software" className="font-bold text-forest-900 underline underline-offset-4">camp health records software</Link>. Replacing your registration system too? Compare the <Link href="/campbrain-alternative" className="font-bold text-forest-900 underline underline-offset-4">CampBrain alternative</Link>.</p>
        </div>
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
          Open the medication log in the demo camp.
        </h2>
        <p className="text-sm sm:text-base text-stone-300 max-w-xl mx-auto leading-relaxed">
          Have your nurse click through real doses before you decide. When you are ready, health records come with registration, not as a second subscription.
        </p>
        <div className="pt-2 flex flex-col sm:flex-row justify-center gap-3">
          <Link
            href="/demo"
            className="px-10 py-4 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-stone-950 font-black text-sm shadow-xl active:scale-98 transition-transform"
          >
            Try the Demo Medication Log →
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
