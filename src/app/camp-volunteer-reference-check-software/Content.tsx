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
    "q": "How are volunteer references handled today?",
    "a": "The volunteer application collects one reference's name, phone, and email. The camp director reviews it by hand, makes the call, and marks the reference approved in the director dashboard."
  },
  {
    "q": "What happens if a reference doesn't answer the phone call?",
    "a": "Camp staff decide how to follow up when a reference does not answer. CamperRoster does not place calls, leave voicemails, or send texts to references."
  },
  {
    "q": "Does CamperRoster record reference calls?",
    "a": "No. Calls are made by camp staff from their own phones, so there is no recording or transcript in CamperRoster. The reference details and the approval stay with the application."
  },
  {
    "q": "Is volunteer reference tracking included in CamperRoster's platform pricing?",
    "a": "Yes. Volunteer applications and reference review are included in the per-camper price at no extra charge."
  }
];

  return (
    <main className="space-y-16 sm:space-y-24 pb-24 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-10">
      
      {/* 1. HERO SECTION */}
      <section className="text-center space-y-6 max-w-4xl mx-auto">
        <span className="eyebrow-pill bg-forest-100 text-forest-950 border border-forest-300">
          <Sparkles className="w-3.5 h-3.5 text-amber-700" />
          <span>VOLUNTEER APPLICATIONS • REFERENCE TRACKING</span>
        </span>
        
        <h1 className="font-display font-black text-3xl sm:text-5xl lg:text-6xl text-stone-950 tracking-tight leading-[1.1]">
          Keep Every Volunteer Reference With the Application.
        </h1>
        
        <p className="text-base sm:text-xl text-stone-600 font-medium max-w-3xl mx-auto leading-relaxed">
          Each volunteer application records a reference's name, phone, and email. The camp director reviews it by hand and approves it in the same dashboard as medical holds.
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
            <span>One Reference Per Application</span>
          </span>
          <span className="flex items-center gap-1.5 text-stone-800">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>Director Review in the Dashboard</span>
          </span>
          <span className="flex items-center gap-1.5 text-stone-800">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>Included at No Extra Charge</span>
          </span>
        </div>
      </section>

      {/* REAL PRODUCT SCREEN */}
      <section className="max-w-5xl mx-auto space-y-4">
        <ProductShot name="admin" alt="Director dashboard with volunteer references waiting for review" caption="The director dashboard in the demo camp. Reference notes wait in the same queue as medical holds." />
        <p className="text-center text-sm font-bold">
          <Link href="/demo" className="text-forest-900 underline underline-offset-4 hover:text-forest-700">See every screen in the product tour →</Link>
        </p>
      </section>

      {/* 2. THE WORKFLOW */}
      <section className="space-y-8">
        <div className="max-w-3xl space-y-2">
          <span className="font-mono text-xs font-bold uppercase text-forest-800 tracking-wider">FROM APPLICATION TO DECISION</span>
          <h2 className="font-display font-black text-2xl sm:text-4xl text-stone-950">
            The Volunteer Reference Check Workflow, Step by Step
          </h2>
          <p className="text-sm text-stone-600 leading-relaxed">
            This page is only about one job: getting from a volunteer&apos;s application to a reference you have actually spoken to and a yes or no on file.
          </p>
        </div>
        <div className="space-y-4">
          <div className="flex gap-5 p-5 sm:p-6 rounded-2xl bg-white border-2 border-stone-200">
            <span className="font-mono text-2xl font-black text-forest-700 w-10 shrink-0">01</span>
            <div className="space-y-1">
              <h3 className="font-display font-black text-lg text-stone-950">The volunteer applies</h3>
              <p className="text-sm text-stone-700 leading-relaxed">They fill in name, email, mobile, date of birth, and the role they want, then name one pastor or professional reference with a phone number and email. The confirmation screen tells them a director reviews references before anyone is contacted.</p>
            </div>
          </div>
          <div className="flex gap-5 p-5 sm:p-6 rounded-2xl bg-white border-2 border-stone-200">
            <span className="font-mono text-2xl font-black text-forest-700 w-10 shrink-0">02</span>
            <div className="space-y-1">
              <h3 className="font-display font-black text-lg text-stone-950">It lands in Current Intake</h3>
              <p className="text-sm text-stone-700 leading-relaxed">The Volunteers tab lists each application with its status and background-check status, next to the camper registrations your office is already working through.</p>
            </div>
          </div>
          <div className="flex gap-5 p-5 sm:p-6 rounded-2xl bg-white border-2 border-stone-200">
            <span className="font-mono text-2xl font-black text-forest-700 w-10 shrink-0">03</span>
            <div className="space-y-1">
              <h3 className="font-display font-black text-lg text-stone-950">A person makes the call</h3>
              <p className="text-sm text-stone-700 leading-relaxed">The director, or a staff member with the Red shirt role, phones the reference from the number on file and asks your camp&apos;s questions. CamperRoster does not dial, text, or record anyone.</p>
            </div>
          </div>
          <div className="flex gap-5 p-5 sm:p-6 rounded-2xl bg-white border-2 border-stone-200">
            <span className="font-mono text-2xl font-black text-forest-700 w-10 shrink-0">04</span>
            <div className="space-y-1">
              <h3 className="font-display font-black text-lg text-stone-950">Accept or Not accepted</h3>
              <p className="text-sm text-stone-700 leading-relaxed">Accept shows you the welcome email first and sends it when you confirm. Not accepted records the decision quietly, with no email to the applicant.</p>
            </div>
          </div>
        </div>
      </section>

      {/* 3. CLEARANCES */}
      <section className="bg-stone-100 rounded-3xl p-6 sm:p-12 border border-stone-200 grid grid-cols-1 md:grid-cols-2 gap-8">
        <div className="space-y-3">
          <Lock className="w-6 h-6 text-forest-800" />
          <h2 className="font-display font-black text-2xl text-stone-950">Clearances that expire before camp</h2>
          <p className="text-sm text-stone-700 leading-relaxed">
            Background checks, PGC, and VIRTUS certificates are uploaded as documents and reviewed in the same queue as camper medical forms. The Expiring soon list shows the ones that run out before your camp dates, so you chase them in April instead of at staff orientation.
          </p>
        </div>
        <div className="space-y-3">
          <Users className="w-6 h-6 text-forest-800" />
          <h2 className="font-display font-black text-2xl text-stone-950">Volunteers who come back</h2>
          <p className="text-sm text-stone-700 leading-relaxed">
            Clearances last five years. A returning volunteer who applies with the same email keeps the clearances already on file, and the Returning screen lists last year&apos;s volunteers who have not applied yet.
          </p>
        </div>
      </section>

      {/* 4. WHAT IT DOES NOT DO */}
      <section className="max-w-3xl mx-auto space-y-4">
        <h2 className="font-display font-black text-2xl sm:text-3xl text-stone-950">What this does not replace</h2>
        <ul className="space-y-3 text-sm text-stone-700">
          <li className="flex gap-3"><XCircle className="w-5 h-5 text-rose-700 shrink-0 mt-0.5" /><span>It does not run criminal background checks. You order those from your usual provider and track the result here.</span></li>
          <li className="flex gap-3"><XCircle className="w-5 h-5 text-rose-700 shrink-0 mt-0.5" /><span>It does not interview references for you. The questions and the judgment stay with your staff.</span></li>
          <li className="flex gap-3"><CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" /><span>It keeps the reference, the clearances, and your decision in one record you can find next summer.</span></li>
        </ul>
      </section>

      {/* 5. RELATED */}
      <section className="rounded-3xl bg-white border-2 border-stone-200 p-6 sm:p-10 space-y-3">
        <p className="text-sm text-stone-700"><b className="text-stone-950">Related guide:</b> <Link href="/blog/camp-counselor-reference-check-questions" className="font-bold text-forest-900 underline underline-offset-4">camp counselor reference check questions that actually tell you something</Link>.</p>
        <p className="text-sm text-stone-700">Faith-based camp screening pastoral references? See <Link href="/christian-camp-software" className="font-bold text-forest-900 underline underline-offset-4">Christian camp software</Link>. Want the whole season in one place? Read about <Link href="/summer-camp-management-software" className="font-bold text-forest-900 underline underline-offset-4">summer camp management software</Link>.</p>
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
          Publish your volunteer form before hiring season.
        </h2>
        <p className="text-sm sm:text-base text-stone-300 max-w-xl mx-auto leading-relaxed">
          Volunteer applications and reference tracking come with the same $3-per-camper price as registration. Volunteers themselves are not billed.
        </p>
        <div className="pt-2 flex flex-col sm:flex-row justify-center gap-3">
          <Link
            href="/start"
            className="px-10 py-4 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-stone-950 font-black text-sm shadow-xl active:scale-98 transition-transform"
          >
            Create Your Volunteer Form →
          </Link>
        </div>
      </section>

    </main>
  );
}
