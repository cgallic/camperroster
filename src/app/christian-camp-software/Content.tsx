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
    "q": "Can we use our church camp's own reference questions?",
    "a": "Yes. The director calls the reference and asks your camp's own doctrinal, character, and safety questions. CamperRoster keeps the reference's details and the approval with the volunteer application."
  },
  {
    "q": "Can we lower the cost for a family our church is helping?",
    "a": "Yes. Admins can set a custom total for a family by hand on the finance screen. There are no promo or sponsor codes."
  },
  {
    "q": "Does CamperRoster handle bunk notes for campers?",
    "a": "Yes. Staff enter bunk notes for campers, and directors print them in one click for daily mail call. Parents cannot send notes from the portal yet."
  },
  {
    "q": "How does CamperRoster help non-profit Christian camp budgets?",
    "a": "By skipping year-round monthly fees (CampSite, for example, is $249/month, billed monthly) and bundling registration, medical eMAR, and bunk notes into one platform, camps stop paying for software in the months nobody registers."
  }
];

  return (
    <main className="space-y-16 sm:space-y-24 pb-24 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-10">
      
      {/* 1. HERO SECTION */}
      <section className="text-center space-y-6 max-w-4xl mx-auto">
        <span className="eyebrow-pill bg-forest-100 text-forest-950 border border-forest-300">
          <Sparkles className="w-3.5 h-3.5 text-amber-700" />
          <span>BUILT FOR FAITH-BASED CAMPS & CCCA MEMBERS</span>
        </span>
        
        <h1 className="font-display font-black text-3xl sm:text-5xl lg:text-6xl text-stone-950 tracking-tight leading-[1.1]">
          Christian Camp Software for Ministry Camps, Retreats, and Conference Centers.
        </h1>
        
        <p className="text-base sm:text-xl text-stone-600 font-medium max-w-3xl mx-auto leading-relaxed">
          One platform for the whole ministry year: registration, Health Lodge eMAR, cashless canteen, Bunk Notes mail call, and volunteer reference tracking — with $0/month across your off-season. Built for CCCA member camps and conference centers.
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
            <span>Pastoral Reference Tracking</span>
          </span>
          <span className="flex items-center gap-1.5 text-stone-800">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>$0 Off-Season Winter Retainer</span>
          </span>
          <span className="flex items-center gap-1.5 text-stone-800">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>Family Payment Plans</span>
          </span>
        </div>
      </section>

      {/* REAL PRODUCT SCREEN */}
      <section className="max-w-5xl mx-auto space-y-4">
        <ProductShot name="bunk-notes" alt="Bunk notes from parents ready to print for cabin mail call" caption="Bunk notes in the demo camp, ready to print for mail call." />
        <p className="text-center text-sm font-bold">
          <Link href="/demo" className="text-forest-900 underline underline-offset-4 hover:text-forest-700">See every screen in the product tour →</Link>
        </p>
      </section>

      {/* 2. A MINISTRY CAMP WEEK, DAY BY DAY */}
      <section className="space-y-8">
        <div className="max-w-3xl space-y-2">
          <span className="font-mono text-xs font-bold uppercase text-forest-800 tracking-wider">THE WEEK ITSELF</span>
          <h2 className="font-display font-black text-2xl sm:text-4xl text-stone-950">
            What Christian Camp Software Has to Carry Once Campers Arrive
          </h2>
          <p className="text-sm text-stone-600 leading-relaxed">
            Sign-ups are the easy part. A ministry camp week runs on volunteers you can vouch for, cabin and chapel groups that make sense, a health lodge that knows who takes what, and a store that does not need a cash box.
          </p>
        </div>
        <ol className="relative border-l-2 border-forest-200 ml-3 space-y-8">
          <li className="pl-8 relative">
            <span className="absolute -left-[13px] top-0 w-6 h-6 rounded-full bg-forest-800 text-white text-xs font-black flex items-center justify-center">1</span>
            <h3 className="font-display font-black text-lg text-stone-950">Spring: volunteers apply and get vetted</h3>
            <p className="text-sm text-stone-700 leading-relaxed max-w-3xl">
              Counselors, kitchen crew, and nurses apply through your volunteer form and name a pastor or professional reference. The director calls that person with your camp&apos;s own character and safety questions, then accepts or declines the application. Clearances such as background checks carry forward for a returning volunteer who applies with the same email.
            </p>
          </li>
          <li className="pl-8 relative">
            <span className="absolute -left-[13px] top-0 w-6 h-6 rounded-full bg-forest-800 text-white text-xs font-black flex items-center justify-center">2</span>
            <h3 className="font-display font-black text-lg text-stone-950">The week before: cabins become chapel families</h3>
            <p className="text-sm text-stone-700 leading-relaxed max-w-3xl">
              Campers are placed into cabins by grade and gender, and you move the few exceptions by hand. Each cabin gets its counselors and a lead counselor, which is often the same group that sits together in chapel and meets for evening devotions.
            </p>
          </li>
          <li className="pl-8 relative">
            <span className="absolute -left-[13px] top-0 w-6 h-6 rounded-full bg-forest-800 text-white text-xs font-black flex items-center justify-center">3</span>
            <h3 className="font-display font-black text-lg text-stone-950">During camp: the health lodge and the store</h3>
            <p className="text-sm text-stone-700 leading-relaxed max-w-3xl">
              The camp nurse works from a medication log that lists what is due at each meal time and stamps every dose with the time and who gave it. Down the hill, canteen staff look a camper up by name and charge a snack to their wallet.
            </p>
          </li>
          <li className="pl-8 relative">
            <span className="absolute -left-[13px] top-0 w-6 h-6 rounded-full bg-forest-800 text-white text-xs font-black flex items-center justify-center">4</span>
            <h3 className="font-display font-black text-lg text-stone-950">Every afternoon: bunk notes for mail call</h3>
            <p className="text-sm text-stone-700 leading-relaxed max-w-3xl">
              Staff enter notes for campers and print the day&apos;s batch in one click, so mail call happens before free time instead of after lights out.
            </p>
          </li>
        </ol>
      </section>

      {/* 3. STAFF SAFETY */}
      <section className="bg-stone-950 text-white rounded-3xl p-6 sm:p-12 space-y-6">
        <div className="flex items-center gap-3">
          <ShieldCheck className="w-7 h-7 text-emerald-400" />
          <h2 className="font-display font-black text-2xl sm:text-3xl">Who sees what on your staff</h2>
        </div>
        <p className="text-sm text-stone-300 leading-relaxed max-w-3xl">
          A ministry camp leans on people who are only there for a week. Each person you invite gets a role, and the role decides the screens they can open.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <p className="p-4 rounded-xl bg-white/5 border border-white/10"><b className="text-emerald-300">Nurse:</b> health profiles and the medication log.</p>
          <p className="p-4 rounded-xl bg-white/5 border border-white/10"><b className="text-emerald-300">Counselor:</b> their own cabin roster and the canteen, not the medical files.</p>
          <p className="p-4 rounded-xl bg-white/5 border border-white/10"><b className="text-emerald-300">Registrar:</b> registrations, forms, cabins, and documents, but not health records.</p>
          <p className="p-4 rounded-xl bg-white/5 border border-white/10"><b className="text-emerald-300">Red shirt:</b> volunteer applications, references, and background checks.</p>
        </div>
      </section>

      {/* 4. BUDGET NOTE */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
        <div className="space-y-3">
          <h2 className="font-display font-black text-2xl sm:text-3xl text-stone-950">A price that follows your camper count</h2>
          <p className="text-sm text-stone-700 leading-relaxed">
            Many Christian camps are non-profits with one big summer and a quiet winter. CamperRoster charges $3 per registered camper, with the first 25 free each camp year, no setup fee, and no monthly minimum. In January, when nobody is registering, the bill is $0.
          </p>
          <p className="text-sm text-stone-700 leading-relaxed">
            For comparison, CampSite publishes plans from $249 a month, which a camp pays in every month of the year.
          </p>
        </div>
        <div className="p-6 rounded-2xl bg-amber-50 border-2 border-amber-200 space-y-2">
          <HeartHandshake className="w-6 h-6 text-amber-800" />
          <p className="text-sm text-stone-800 leading-relaxed">
            Helping a family your church sponsors? An admin can set that family&apos;s total by hand on the finance screen.
          </p>
        </div>
      </section>

      {/* 5. RELATED PAGES */}
      <section className="rounded-3xl border-2 border-dashed border-stone-300 p-6 sm:p-10 space-y-3">
        <h2 className="font-display font-black text-xl text-stone-950">Related pages</h2>
        <p className="text-sm text-stone-700">Mainly need sign-ups from youth groups? <Link href="/church-camp-registration-software" className="font-bold text-forest-900 underline underline-offset-4">Church camp registration software</Link> covers group links, siblings, and payment plans.</p>
        <p className="text-sm text-stone-700">Screening counselors is the bottleneck? See <Link href="/camp-volunteer-reference-check-software" className="font-bold text-forest-900 underline underline-offset-4">volunteer reference checks</Link> and <Link href="/camp-health-records-software" className="font-bold text-forest-900 underline underline-offset-4">camp health records</Link>.</p>
        <p className="text-sm text-stone-700">Related guide: <Link href="/blog/camp-counselor-reference-check-questions" className="font-bold text-forest-900 underline underline-offset-4">camp counselor reference check questions that tell you something</Link>.</p>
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
          Set up this summer&apos;s ministry week.
        </h2>
        <p className="text-sm sm:text-base text-stone-300 max-w-xl mx-auto leading-relaxed">
          Create the camp, invite your nurse and volunteer coordinator, and publish a camper form and a volunteer form. Most camps finish setup in an afternoon.
        </p>
        <div className="pt-2 flex flex-col sm:flex-row justify-center gap-3">
          <Link
            href="/start"
            className="px-10 py-4 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-stone-950 font-black text-sm shadow-xl active:scale-98 transition-transform"
          >
            Start Your Camp ($0 Setup) →
          </Link>
        </div>
      </section>

    </main>
  );
}
