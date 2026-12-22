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
    "q": "Can families from several churches register for one camp session?",
    "a": "Yes. Each family registers through the same session link and gets its own balance. There are no church group blocks or per-church balances, but admins can set a custom total for a family by hand."
  },
  {
    "q": "How does CamperRoster help youth pastors review volunteer references?",
    "a": "CamperRoster collects pastoral and mentor reference details with each volunteer application and keeps the director's manual review attached to the applicant. The director makes the calls."
  },
  {
    "q": "Does CamperRoster charge off-season retainer fees?",
    "a": "No! CamperRoster charges $0/month in the off-season. You only pay when campers register."
  },
  {
    "q": "Can parents pay in monthly installments?",
    "a": "Yes. Families choose pay in full, two payments, or monthly at registration. Each installment gets a due date, and parents pay it by card through Stripe Checkout from the parent portal."
  }
];

  return (
    <main className="space-y-16 sm:space-y-24 pb-24 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-10">
      
      {/* 1. HERO SECTION */}
      <section className="text-center space-y-6 max-w-4xl mx-auto">
        <span className="eyebrow-pill bg-forest-100 text-forest-950 border border-forest-300">
          <Sparkles className="w-3.5 h-3.5 text-amber-700" />
          <span>CHURCH YOUTH CAMPS & RETREATS</span>
        </span>
        
        <h1 className="font-display font-black text-3xl sm:text-5xl lg:text-6xl text-stone-950 tracking-tight leading-[1.1]">
          Church Camp Registration Software Built for Youth Group Sign-Ups.
        </h1>
        
        <p className="text-base sm:text-xl text-stone-600 font-medium max-w-3xl mx-auto leading-relaxed">
          Open a session, share one link, and let youth group families finish registration on a phone. Health forms, typed e-signatures, cabin buddy requests, and card payment plans are all handled inside the form.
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
            <span>Shareable Registration Links</span>
          </span>
          <span className="flex items-center gap-1.5 text-stone-800">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>Pastoral Reference Tracking</span>
          </span>
          <span className="flex items-center gap-1.5 text-stone-800">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>Card Payment Plans</span>
          </span>
        </div>
      </section>

      {/* REAL PRODUCT SCREEN */}
      <section className="max-w-5xl mx-auto space-y-4">
        <ProductShot name="cabins" alt="Cabin board placing church campers by grade and gender with spots remaining" caption="The cabin board in the demo camp, with buddy-friendly placement and spots left per cabin." />
        <p className="text-center text-sm font-bold">
          <Link href="/demo" className="text-forest-900 underline underline-offset-4 hover:text-forest-700">See every screen in the product tour →</Link>
        </p>
      </section>

      {/* 2. WHO DOES WHAT DURING SIGN-UPS */}
      <section className="space-y-8">
        <div className="max-w-3xl space-y-2">
          <span className="font-mono text-xs font-bold uppercase text-forest-800 tracking-wider">ONE LINK, THREE JOBS</span>
          <h2 className="font-display font-black text-2xl sm:text-4xl text-stone-950">
            How a Youth Group Signs Up for Church Camp
          </h2>
          <p className="text-sm text-stone-600 leading-relaxed">
            Church camp registration has three people in it: the youth pastor who recruits the group, the parent who fills in the form, and the camp office that has to turn it all into a roster.
          </p>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="p-6 rounded-2xl bg-forest-50 border-2 border-forest-200 space-y-3">
            <Users className="w-6 h-6 text-forest-800" />
            <h3 className="font-display font-black text-lg text-stone-950">The youth pastor</h3>
            <p className="text-sm text-stone-700 leading-relaxed">
              Gets one session link and posts it in the church group chat, the bulletin, or a Sunday announcement slide. There is no group roster to type in and no spreadsheet to send the camp afterward.
            </p>
          </div>
          <div className="p-6 rounded-2xl bg-amber-50 border-2 border-amber-200 space-y-3">
            <Tablet className="w-6 h-6 text-amber-800" />
            <h3 className="font-display font-black text-lg text-stone-950">The parent</h3>
            <p className="text-sm text-stone-700 leading-relaxed">
              Opens the link on a phone in the church parking lot and finishes it there: camper details, allergies and medications, a cabin buddy request, a typed signature, and a payment plan.
            </p>
          </div>
          <div className="p-6 rounded-2xl bg-stone-50 border-2 border-stone-200 space-y-3">
            <FileSpreadsheet className="w-6 h-6 text-stone-700" />
            <h3 className="font-display font-black text-lg text-stone-950">The camp office</h3>
            <p className="text-sm text-stone-700 leading-relaxed">
              Sees each registration land in Current Intake, with flagged answers (a peanut allergy, a seizure history) marked for review and every family&apos;s balance on the finance screen.
            </p>
          </div>
        </div>
        <p className="text-xs text-stone-500 max-w-3xl">
          Families from several churches can use the same link. Each family registers its own kids and carries its own balance; CamperRoster does not bill a church as a group.
        </p>
      </section>

      {/* 3. SIBLINGS, RETURNING FAMILIES, PAYMENT PLANS */}
      <section className="bg-white rounded-3xl p-6 sm:p-12 border-2 border-stone-200 space-y-10">
        <h2 className="font-display font-black text-2xl sm:text-3xl text-stone-950 max-w-3xl">
          The Three Registration Details Church Camps Ask About Most
        </h2>
        <div className="space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-[12rem_1fr] gap-3 md:gap-8">
            <b className="font-display font-black text-base text-forest-900">Brothers and sisters</b>
            <p className="text-sm text-stone-700 leading-relaxed">
              A parent adds a second or third child to the same family instead of starting over, so the guardian, address, and emergency contacts are entered once. If you give a family discount, set the amount in Camp settings and it applies to the household&apos;s total.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-[12rem_1fr] gap-3 md:gap-8">
            <b className="font-display font-black text-base text-forest-900">Families who came last year</b>
            <p className="text-sm text-stone-700 leading-relaxed">
              Returning families are matched to their household from the previous season, and a file such as last year&apos;s insurance card can be kept for this one. The Returning screen lists last summer&apos;s campers who have not signed up yet, so the youth pastor knows who to nudge.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-[12rem_1fr] gap-3 md:gap-8">
            <b className="font-display font-black text-base text-forest-900">Paying over the spring</b>
            <p className="text-sm text-stone-700 leading-relaxed">
              At checkout the parent picks pay in full, two payments, or monthly. Each installment gets a due date, and parents pay it by card from the family portal through Stripe. When a church covers part of a camper&apos;s cost, an admin can set that family&apos;s total by hand.
            </p>
          </div>
        </div>
      </section>

      {/* 4. PHONE-FIRST FORM CHECKLIST */}
      <section className="space-y-6">
        <div className="text-center max-w-3xl mx-auto space-y-2">
          <h2 className="font-display font-black text-2xl sm:text-4xl text-stone-950">
            What Has to Work on a Parent&apos;s Phone
          </h2>
          <p className="text-sm text-stone-600">Most church camp forms are filled in on a phone between other things. These are the parts that usually break, and how the CamperRoster form handles them.</p>
        </div>
        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-4xl mx-auto">
          <li className="flex gap-3 p-5 rounded-2xl border border-stone-200 bg-white">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            <span className="text-sm text-stone-700"><b className="text-stone-950">Short pages, not one long scroll.</b> The form is split into steps, so a parent who stops halfway can see where they are.</span>
          </li>
          <li className="flex gap-3 p-5 rounded-2xl border border-stone-200 bg-white">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            <span className="text-sm text-stone-700"><b className="text-stone-950">Photos as uploads.</b> A physical form or insurance card can be a photo from the phone camera.</span>
          </li>
          <li className="flex gap-3 p-5 rounded-2xl border border-stone-200 bg-white">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            <span className="text-sm text-stone-700"><b className="text-stone-950">A typed signature.</b> No printing, signing, and scanning a release form.</span>
          </li>
          <li className="flex gap-3 p-5 rounded-2xl border border-stone-200 bg-white">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            <span className="text-sm text-stone-700"><b className="text-stone-950">Buddy requests in a box.</b> The camper&apos;s friend from youth group goes on the form, not in an email to the office.</span>
          </li>
        </ul>
      </section>

      {/* 5. RELATED PAGES */}
      <section className="rounded-3xl bg-stone-100 border border-stone-200 p-6 sm:p-10 space-y-4">
        <h2 className="font-display font-black text-xl sm:text-2xl text-stone-950">Planning more than registration?</h2>
        <ul className="space-y-2 text-sm text-stone-700">
          <li>If you also staff the week, run chapel and cabin groups, and staff a health lodge, read about <Link href="/christian-camp-software" className="font-bold text-forest-900 underline underline-offset-4">Christian camp software for the whole ministry week</Link>.</li>
          <li>Still collecting sign-ups in a shared form? See <Link href="/camp-registration-software-vs-google-forms" className="font-bold text-forest-900 underline underline-offset-4">where Google Forms runs out for camp registration</Link>.</li>
          <li>Running a summer VBS too? There is a page on <Link href="/vacation-bible-school-registration-software" className="font-bold text-forest-900 underline underline-offset-4">VBS registration</Link>.</li>
          <li>Related guide: <Link href="/blog/camp-software-off-season-fees" className="font-bold text-forest-900 underline underline-offset-4">why camps pay for software in February</Link>.</li>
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
          Send your youth group one link this week.
        </h2>
        <p className="text-sm sm:text-base text-stone-300 max-w-xl mx-auto leading-relaxed">
          $3 per registered camper, and the first 25 each camp year are free. No setup fee and no monthly minimum, so a single church retreat costs what its sign-ups cost.
        </p>
        <div className="pt-2 flex flex-col sm:flex-row justify-center gap-3">
          <Link
            href="/start"
            className="px-10 py-4 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-stone-950 font-black text-sm shadow-xl active:scale-98 transition-transform"
          >
            Open Church Camp Registration →
          </Link>
        </div>
      </section>

    </main>
  );
}
