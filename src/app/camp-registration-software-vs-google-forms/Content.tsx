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
    "q": "How does CamperRoster pricing compare to free Google Forms?",
    "a": "While Google Forms has no software fee, it costs directors hours of matching payments to spreadsheet rows by hand. CamperRoster charges $0 in the off-season and a flat $3 per registered camper, which can be passed through in the registration fee. The first 25 campers every camp year are free, so a camp with fewer than 25 campers a year pays nothing."
  },
  {
    "q": "Can we bring our existing Google Forms spreadsheet into CamperRoster?",
    "a": "Yes. Download your Google Form responses as an Excel or CSV file and upload it on the Import a roster page. CamperRoster matches the columns, groups siblings into families and shows any rows that need fixing before anything is saved."
  },
  {
    "q": "How do parents pay if we switch from Venmo?",
    "a": "Families choose pay in full, two payments, or monthly at registration. Each installment gets a due date, and parents pay it by card through Stripe Checkout from the parent portal."
  },
  {
    "q": "Is CamperRoster easy for non-technical camp staff to use?",
    "a": "Yes! CamperRoster is designed to be as simple as consumer mobile apps with zero technical setup required."
  }
];

  return (
    <main className="space-y-16 sm:space-y-24 pb-24 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-10">
      
      {/* 1. HERO SECTION */}
      <section className="text-center space-y-6 max-w-4xl mx-auto">
        <span className="eyebrow-pill bg-forest-100 text-forest-950 border border-forest-300">
          <Sparkles className="w-3.5 h-3.5 text-amber-700" />
          <span>SOFTWARE VS SPREADSHEETS</span>
        </span>
        
        <h1 className="font-display font-black text-3xl sm:text-5xl lg:text-6xl text-stone-950 tracking-tight leading-[1.1]">
          Why 35% of Growing Camps Are Moving from Google Forms & Venmo to CamperRoster.
        </h1>
        
        <p className="text-base sm:text-xl text-stone-600 font-medium max-w-3xl mx-auto leading-relaxed">
          Google Forms creates hours of manual payment reconciliation, compliance risks for medical data, and chaotic Sunday check-in. CamperRoster automates registration, waivers, and health eMAR.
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
            <span>Card Payment Plans Through Stripe</span>
          </span>
          <span className="flex items-center gap-1.5 text-stone-800">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>Medical Records Locked to Health Staff</span>
          </span>
          <span className="flex items-center gap-1.5 text-stone-800">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>Fast Gate Drop-Off</span>
          </span>
        </div>
      </section>

      {/* REAL PRODUCT SCREEN */}
      <section className="max-w-5xl mx-auto space-y-4">
        <ProductShot name="checkin" alt="CamperRoster check-in screen listing campers, cabins and canteen balances" caption="Check-in day in the demo camp: every registration, cabin and balance on one screen instead of a spreadsheet." />
        <p className="text-center text-sm font-bold">
          <Link href="/demo" className="text-forest-900 underline underline-offset-4 hover:text-forest-700">See every screen in the product tour →</Link>
        </p>
      </section>

      {/* 2. FOUR CONCRETE GOOGLE FORMS LIMITS */}
      <section className="space-y-8">
        <div className="max-w-3xl space-y-2">
          <span className="font-mono text-xs font-bold uppercase text-rose-800 tracking-wider">WHERE THE FREE FORM STOPS</span>
          <h2 className="font-display font-black text-2xl sm:text-4xl text-stone-950">
            Four Things Google Forms Was Never Built to Do for a Camp
          </h2>
          <p className="text-sm text-stone-600 leading-relaxed">
            Google Forms is a good survey tool. Camp registration is not a survey: it is a family, one or more campers, money owed over time, and health details that have to reach the nurse and nobody else.
          </p>
        </div>
        <div className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 rounded-2xl overflow-hidden border-2 border-stone-200">
            <div className="p-6 bg-rose-50 space-y-2">
              <span className="text-xs font-black uppercase text-rose-800">Google Forms</span>
              <h3 className="font-display font-black text-lg text-stone-950">Every response is a separate row</h3>
              <p className="text-sm text-stone-700">Two siblings mean two submissions with the parent&apos;s phone typed twice, sometimes differently. There is no family record to tie them together.</p>
            </div>
            <div className="p-6 bg-emerald-50 space-y-2">
              <span className="text-xs font-black uppercase text-emerald-800">CamperRoster</span>
              <h3 className="font-display font-black text-lg text-stone-950">One household, several campers</h3>
              <p className="text-sm text-stone-700">Guardians and emergency contacts are entered once for the family, and each child is a camper under it.</p>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 rounded-2xl overflow-hidden border-2 border-stone-200">
            <div className="p-6 bg-rose-50 space-y-2">
              <span className="text-xs font-black uppercase text-rose-800">Google Forms</span>
              <h3 className="font-display font-black text-lg text-stone-950">Payments live somewhere else</h3>
              <p className="text-sm text-stone-700">Parents pay by Venmo, check, or PayPal, and someone matches each payment to a spreadsheet row by name and memo line.</p>
            </div>
            <div className="p-6 bg-emerald-50 space-y-2">
              <span className="text-xs font-black uppercase text-emerald-800">CamperRoster</span>
              <h3 className="font-display font-black text-lg text-stone-950">The balance sits on the family</h3>
              <p className="text-sm text-stone-700">Families pick pay in full, two payments, or monthly. Each installment has a due date and is paid by card through Stripe, so the balance updates itself.</p>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 rounded-2xl overflow-hidden border-2 border-stone-200">
            <div className="p-6 bg-rose-50 space-y-2">
              <span className="text-xs font-black uppercase text-rose-800">Google Forms</span>
              <h3 className="font-display font-black text-lg text-stone-950">Health answers in a shared sheet</h3>
              <p className="text-sm text-stone-700">Allergies and medications end up in the same response sheet as T-shirt sizes, open to whoever has the link, and copied into a binder for the nurse.</p>
            </div>
            <div className="p-6 bg-emerald-50 space-y-2">
              <span className="text-xs font-black uppercase text-emerald-800">CamperRoster</span>
              <h3 className="font-display font-black text-lg text-stone-950">Health records behind a role</h3>
              <p className="text-sm text-stone-700">Health profiles and the medication log open only for the director and nurse roles. A registrar can run registrations without seeing medical details.</p>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 rounded-2xl overflow-hidden border-2 border-stone-200">
            <div className="p-6 bg-rose-50 space-y-2">
              <span className="text-xs font-black uppercase text-rose-800">Google Forms</span>
              <h3 className="font-display font-black text-lg text-stone-950">Every summer starts from zero</h3>
              <p className="text-sm text-stone-700">You copy last year&apos;s form, and returning families type everything again into a new response sheet.</p>
            </div>
            <div className="p-6 bg-emerald-50 space-y-2">
              <span className="text-xs font-black uppercase text-emerald-800">CamperRoster</span>
              <h3 className="font-display font-black text-lg text-stone-950">Returning families are recognized</h3>
              <p className="text-sm text-stone-700">Families are matched to last season&apos;s household, and the Returning screen lists last year&apos;s campers who have not signed up yet.</p>
            </div>
          </div>
        </div>
      </section>

      {/* 3. WHEN GOOGLE FORMS IS ENOUGH */}
      <section className="bg-white rounded-3xl p-6 sm:p-10 border-2 border-stone-300 grid grid-cols-1 md:grid-cols-2 gap-8">
        <div className="space-y-3">
          <h2 className="font-display font-black text-2xl text-stone-950">When a Google Form is fine</h2>
          <p className="text-sm text-stone-700 leading-relaxed">A free day event with no payment, no overnight stay, and no medications. If that is your camp, keep the form.</p>
        </div>
        <div className="space-y-3">
          <h2 className="font-display font-black text-2xl text-stone-950">When it starts costing you</h2>
          <p className="text-sm text-stone-700 leading-relaxed">The first time you charge money, put kids in cabins, or hand a nurse a list of medications. A camp with 25 or fewer campers a year pays nothing on CamperRoster, because the first 25 each camp year are free; after that it is $3 per registered camper.</p>
        </div>
      </section>

      {/* 4. SWITCHING */}
      <section className="max-w-3xl mx-auto space-y-4">
        <h2 className="font-display font-black text-2xl sm:text-3xl text-stone-950">Moving off the response spreadsheet</h2>
        <p className="text-sm text-stone-700 leading-relaxed">
          Download your Google Forms responses as a CSV or XLSX file and send them over; the roster is brought in during setup. Then rebuild your questions in the CamperRoster form editor, preview the draft as a parent would see it, and publish it when it looks right.
        </p>
        <p className="text-sm text-stone-700 leading-relaxed">
          Church groups switching from a form often start with <Link href="/church-camp-registration-software" className="font-bold text-forest-900 underline underline-offset-4">church camp registration software</Link>. If health paperwork is the reason you are leaving, see <Link href="/camp-health-records-software" className="font-bold text-forest-900 underline underline-offset-4">camp health records software</Link>.
        </p>
        <p className="text-sm text-stone-700">Related guide: <Link href="/blog/camp-medication-administration-record" className="font-bold text-forest-900 underline underline-offset-4">what belongs on a camp medication administration record</Link>.</p>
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
          Retire the response spreadsheet.
        </h2>
        <p className="text-sm sm:text-base text-stone-300 max-w-xl mx-auto leading-relaxed">
          Build your form, send families the link, and watch registrations, balances, and missing paperwork in one place. No setup fee, no monthly minimum.
        </p>
        <div className="pt-2 flex flex-col sm:flex-row justify-center gap-3">
          <Link
            href="/start"
            className="px-10 py-4 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-stone-950 font-black text-sm shadow-xl active:scale-98 transition-transform"
          >
            Build Your Camp Form →
          </Link>
        </div>
      </section>

    </main>
  );
}
