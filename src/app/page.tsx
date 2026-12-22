"use client";

import { useState } from "react";
import Link from "next/link";
import FaqJsonLd from "@/components/FaqJsonLd";
import TryDemoButton from "@/components/TryDemoButton";
import Image from "next/image";
import {
  CheckCircle2,
  ArrowRight,
  PhoneCall,
  Sparkles,
  QrCode,
  DollarSign,
  Users,
  Tablet,
  FileSpreadsheet,
  ChevronDown,
  Mail
} from "lucide-react";

export default function B2BSaasHomePage() {
  const [openFaq, setOpenFaq] = useState<number | null>(null);

  const toggleFaq = (idx: number) => {
    setOpenFaq(openFaq === idx ? null : idx);
  };

  const faqs = [
    {
      q: "How does the $0 off-season pricing model work for our camp?",
      a: "Unlike systems that bill a flat monthly fee (CampSite is $249/month, billed monthly), CamperRoster charges $0/month during your 7 to 9 off-season months, with no setup fee and no annual minimum. You only pay $3 per registered camper, and the first 25 campers every camp year are free."
    },
    {
      q: "How does the volunteer reference check work?",
      a: "The volunteer application collects one reference's name, phone, and email. The camp director reviews it by hand and makes the call. CamperRoster does not place reference calls for you."
    },
    {
      q: "How do we migrate our existing roster data from UltraCamp or spreadsheets?",
      a: "Yes. Upload your UltraCamp, CampBrain, CampMinder or spreadsheet export as an Excel or CSV file, check how the columns match, and your families and campers are on file in minutes. Families already on file are matched, not added twice, and we help if your sheet is messy. Families who register through your CamperRoster portal are added directly."
    },
    {
      q: "Who can see campers' medical records?",
      a: "Only the health staff you assign. Medical disclosures, EpiPen care plans, and insurance card uploads are protected by row-level security in the database, so counselors, canteen staff, and other camps cannot read them."
    }
  ];

  return (
    <main className="space-y-16 sm:space-y-24 pb-24 overflow-x-hidden">
      
      {/* 1. HERO SECTION (B2B SAAS SOFTWARE FOR CAMP DIRECTORS) */}
      <section className="px-3 sm:px-6 lg:px-8 pt-4 sm:pt-10">
        <div className="max-w-6xl mx-auto rounded-3xl overflow-hidden relative min-h-[580px] sm:min-h-[640px] flex flex-col justify-between p-6 sm:p-12 lg:p-16 border-2 border-stone-800 shadow-2xl bg-stone-950">
          
          {/* BACKGROUND WITH SOLID DARK SCRIM */}
          <Image
            src="/images/camp_hero.jpg"
            alt="Camp Management Software Background"
            fill
            priority
            className="object-cover opacity-30 filter brightness-75"
          />

          {/* TOP EYEBROW BADGES */}
          <div className="relative z-10 flex flex-wrap items-center gap-2 sm:gap-3">
            <span className="bg-amber-400 text-stone-950 font-black text-xs px-3.5 py-1.5 rounded-full shadow-md">
              THE CAMP OPERATING SYSTEM
            </span>
            <span className="bg-emerald-400 text-stone-950 font-black text-xs px-3.5 py-1.5 rounded-full shadow-md flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5" />
              <span>$0/MO IN OFF-SEASON</span>
            </span>
            <Link
              href="/ultracamp-alternative"
              className="text-xs font-mono font-bold text-stone-300 bg-white/10 hover:bg-white/20 px-3.5 py-1.5 rounded-full transition-colors backdrop-blur-xs flex items-center gap-1"
            >
              <span>vs UltraCamp — compare the math →</span>
            </Link>
          </div>

          {/* HERO HEADLINE & B2B SOFTWARE CTAS */}
          <div className="relative z-10 max-w-3xl space-y-6 pt-8 sm:pt-12">
            <h1 className="font-display font-black text-3xl sm:text-5xl lg:text-6xl text-white tracking-tight leading-[1.1] drop-shadow-md">
              Get every camper and volunteer ready <span className="text-emerald-400">before opening day.</span>
            </h1>

            <p className="text-base sm:text-xl text-stone-200 font-medium leading-relaxed max-w-2xl drop-shadow-sm">
              Camp registration software and a camp OS for health records and day-to-day operations. Built to simplify parent registration, keep staff reference work organized, and cut winter software retainers to $0.
            </p>

            {/* ACTION BUTTONS */}
            <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5">
              <Link
                href="/start"
                className="px-8 py-4 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-stone-950 font-black text-sm sm:text-base flex items-center justify-center gap-2 shadow-xl cursor-pointer active:scale-98 transition-transform"
              >
                <span>Launch Your Camp ($0 Setup)</span>
                <ArrowRight className="w-4 h-4 stroke-[3]" />
              </Link>
              <Link
                href="/demo"
                className="px-6 py-4 rounded-xl bg-stone-900/90 hover:bg-stone-900 text-white font-bold text-xs sm:text-sm border border-stone-700 flex items-center justify-center gap-2 backdrop-blur-xs"
              >
                <span>Take the product tour →</span>
              </Link>
              <TryDemoButton
                source="home_hero"
                label="Try the demo camp"
                className="w-full px-6 py-4 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs sm:text-sm border border-stone-600"
              />
            </div>

            {/* TRUST BAR / HIGHLIGHTS */}
            <div className="pt-4 flex flex-wrap items-center gap-4 sm:gap-6 text-xs text-stone-300 font-bold border-t border-stone-800/80">
              <span className="flex items-center gap-1.5 text-stone-200">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>Zero Off-Season Fees</span>
              </span>
              <span className="flex items-center gap-1.5 text-stone-200">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>Volunteer Reference Tracking</span>
              </span>
              <span className="flex items-center gap-1.5 text-stone-200">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>Health Lodge Tablet eMAR</span>
              </span>
              <span className="flex items-center gap-1.5 text-stone-200">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>Health Records Locked to Health Staff</span>
              </span>
            </div>

          </div>

        </div>
      </section>

      {/* WHO IT'S FOR: links to the use-case and comparison pages */}
      <section aria-labelledby="who-its-for" className="px-3 sm:px-6 lg:px-8 max-w-6xl mx-auto">
        <h2 id="who-its-for" className="font-mono text-xs font-bold uppercase text-stone-500 tracking-wider text-center">
          Who it&apos;s for
        </h2>
        <ul className="mt-4 flex flex-wrap justify-center gap-2">
          {[
            { href: "/church-camp-registration-software", label: "Church camps" },
            { href: "/christian-camp-software", label: "Christian camps & retreats" },
            { href: "/summer-camp-management-software", label: "Summer camps" },
            { href: "/camp-health-records-software", label: "Camp health records" },
            { href: "/camp-check-in-software", label: "Camp check-in" },
            { href: "/vacation-bible-school-registration-software", label: "VBS registration" },
            { href: "/free-camp-registration-software", label: "Free for small camps" },
            { href: "/campminder-alternative", label: "CampMinder alternative" },
            { href: "/campbrain-alternative", label: "CampBrain alternative" },
            { href: "/campdoc-alternative", label: "CampDoc alternative" },
            { href: "/ultracamp-alternative", label: "UltraCamp alternative" }
          ].map((l) => (
            <li key={l.href}>
              <Link
                href={l.href}
                className="inline-block text-xs font-bold text-forest-900 bg-forest-100 hover:bg-forest-200 border border-forest-200 px-3.5 py-1.5 rounded-full transition-colors"
              >
                {l.label}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* 2. THE COMPLETE SOFTWARE OPERATIONS SUITE WITH AUTHENTIC PHOTOGRAPHY */}
      <section className="px-3 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-12">
        <div className="text-center max-w-3xl mx-auto space-y-3">
          <span className="eyebrow-pill bg-forest-100 text-forest-900 border border-forest-200">
            ALL-IN-ONE CAMP OPERATING SYSTEM
          </span>
          <h2 className="font-display font-black text-3xl sm:text-5xl text-stone-950">
            Everything your camp needs in one unified platform.
          </h2>
          <p className="text-sm sm:text-base text-stone-600 font-medium">
            Replace 4 fragmented software subscriptions with one intuitive platform built for directors, nurses, counselors, and parents.
          </p>
        </div>

        <div id="videos" className="space-y-6">
          <div className="max-w-5xl mx-auto rounded-3xl overflow-hidden border-2 border-stone-800 shadow-2xl bg-stone-950">
            <video
              controls
              playsInline
              preload="none"
              poster="/videos/camperroster-overview-poster.png"
              className="w-full aspect-video"
            >
              <source src="/videos/camperroster-overview.mp4" type="video/mp4" />
            </video>
          </div>
          <p className="text-center text-sm text-stone-600 font-medium">
            A short tour of the director workspace, using the demo camp.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {[
              { slug: "cabins", title: "Cabin placement", body: "Campers fill cabins by grade and gender, with each cabin's beds counted against its cap." },
              { slug: "emar", title: "Medication log", body: "The nurse records each dose in the health lodge." },
              { slug: "pos", title: "Canteen register", body: "Campers buy from the camp store with money their parents put on account." },
              { slug: "team-roles", title: "Team and roles", body: "Invite staff, give each person a role, and they see only the menu for their job." },
            ].map((v) => (
              <div key={v.slug} className="rounded-2xl overflow-hidden border-2 border-stone-200 bg-white shadow-md">
                <video
                  controls
                  playsInline
                  preload="none"
                  poster={`/videos/camperroster-${v.slug}-poster.png`}
                  className="w-full aspect-video bg-stone-100"
                >
                  <source src={`/videos/camperroster-${v.slug}.mp4`} type="video/mp4" />
                </video>
                <div className="p-4 space-y-1">
                  <h3 className="font-display font-black text-lg text-stone-950">{v.title}</h3>
                  <p className="text-xs text-stone-600 leading-relaxed">{v.body}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          
          {/* TOOL 1: 5-STEP REGISTRATION WIZARD */}
          <div className="bg-white rounded-3xl overflow-hidden border-2 border-stone-200 shadow-md hover:border-forest-800 transition-all flex flex-col justify-between">
            <div className="relative h-48 w-full bg-stone-100">
              <Image
                src="/images/camp_parent_reg.jpg"
                alt="Mobile Parent Registration at Home"
                fill
                className="object-cover"
              />
            </div>
            <div className="p-6 space-y-3 flex-1 flex flex-col justify-between">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="font-display font-black text-xl text-stone-950">5-Step Mobile Parent Registration</h3>
                  <span className="text-[10px] font-bold bg-emerald-100 text-emerald-900 px-2.5 py-0.5 rounded-full">NO ZOOM BUGS</span>
                </div>
                <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
                  Frictionless registration wizard with 16px touch inputs (no iOS zoom bugs), insurance card and immunization uploads, and pay-in-full, two-payment, or monthly plans.
                </p>
              </div>
              <Link href="/demo" className="text-xs font-black text-forest-900 flex items-center gap-1 hover:underline pt-3">
                <span>See registration in the product tour →</span>
              </Link>
            </div>
          </div>

          {/* TOOL 2: VOLUNTEER REFERENCES */}
          <div className="bg-white rounded-3xl overflow-hidden border-2 border-amber-300 shadow-md hover:border-amber-500 transition-all flex flex-col justify-between">
            <div className="relative h-48 w-full bg-stone-100">
              <Image
                src="/images/camp_pastor_call.jpg"
                alt="Pastoral and Mentor Reference Check"
                fill
                className="object-cover"
              />
            </div>
            <div className="p-6 space-y-3 flex-1 flex flex-col justify-between bg-amber-50/20">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="font-display font-black text-xl text-stone-950">Volunteer Reference Tracking</h3>
                  <span className="text-[10px] font-bold bg-amber-400 text-stone-950 px-2.5 py-0.5 rounded-full">DIRECTOR REVIEW</span>
                </div>
                <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
                  Each volunteer application records one reference&apos;s name, phone, and email. The director reviews it by hand and decides who to call.
                </p>
              </div>
              <Link href="/camp-volunteer-reference-check-software" className="text-xs font-black text-amber-900 flex items-center gap-1 hover:underline pt-3">
                <span>How reference checks work →</span>
              </Link>
            </div>
          </div>

          {/* TOOL 3: HEALTH LODGE EMAR */}
          <div className="bg-white rounded-3xl overflow-hidden border-2 border-stone-200 shadow-md hover:border-forest-800 transition-all flex flex-col justify-between">
            <div className="relative h-48 w-full bg-stone-100">
              <Image
                src="/screenshots/emar.png"
                alt="CamperRoster medication log showing doses by meal time"
                fill
                className="object-cover object-left-top"
              />
            </div>
            <div className="p-6 space-y-3 flex-1 flex flex-col justify-between">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="font-display font-black text-xl text-stone-950">Health Lodge Tablet eMAR</h3>
                  <span className="text-[10px] font-bold bg-emerald-100 text-emerald-900 px-2.5 py-0.5 rounded-full">Health staff only</span>
                </div>
                <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
                  Tablet medication dispenser for camp nurses. Schedule and log Breakfast, Lunch, Dinner, and Bedtime doses with timestamped records only health staff can see.
                </p>
              </div>
              <Link href="/demo#emar" className="text-xs font-black text-emerald-900 flex items-center gap-1 hover:underline pt-3">
                <span>See the medication log →</span>
              </Link>
            </div>
          </div>

          {/* TOOL 4: 45-SEC EXPRESS GATE CHECK-IN */}
          <div className="bg-white rounded-3xl overflow-hidden border-2 border-stone-200 shadow-md hover:border-forest-800 transition-all flex flex-col justify-between">
            <div className="relative h-48 w-full bg-stone-100">
              <Image
                src="/screenshots/checkin.png"
                alt="CamperRoster check-in screen listing campers and cabins"
                fill
                className="object-cover object-left-top"
              />
            </div>
            <div className="p-6 space-y-3 flex-1 flex flex-col justify-between">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="font-display font-black text-xl text-stone-950">Fast Gate Check-In</h3>
                  <span className="text-[10px] font-bold bg-purple-100 text-purple-900 px-2.5 py-0.5 rounded-full">ZERO TRAFFIC</span>
                </div>
                <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
                  Cut Sunday drop-off lines. Gate staff search the camper by name, see their cabin and counselor, and confirm arrival with one tap.
                </p>
              </div>
              <Link href="/demo#checkin" className="text-xs font-black text-purple-900 flex items-center gap-1 hover:underline pt-3">
                <span>See check-in day →</span>
              </Link>
            </div>
          </div>

          {/* TOOL 5: CASHLESS CANTEEN STORE POS */}
          <div className="bg-white rounded-3xl overflow-hidden border-2 border-stone-200 shadow-md hover:border-forest-800 transition-all flex flex-col justify-between">
            <div className="relative h-48 w-full bg-stone-100">
              <Image
                src="/screenshots/pos.png"
                alt="CamperRoster canteen register charging a camper wallet"
                fill
                className="object-cover object-left-top"
              />
            </div>
            <div className="p-6 space-y-3 flex-1 flex flex-col justify-between">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="font-display font-black text-xl text-stone-950">Cashless Canteen Store POS</h3>
                  <span className="text-[10px] font-bold bg-sky-100 text-sky-900 px-2.5 py-0.5 rounded-full">CANTEEN POS</span>
                </div>
                <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
                  Campers buy snacks from a prepaid canteen wallet. Staff find them by name, charge the sale, and every purchase is logged, with zero cash lost in the lake.
                </p>
              </div>
              <Link href="/demo#pos" className="text-xs font-black text-sky-900 flex items-center gap-1 hover:underline pt-3">
                <span>See the canteen register →</span>
              </Link>
            </div>
          </div>

          {/* TOOL 6: DAILY BUNK NOTES BATCH PRINTER */}
          <div className="bg-white rounded-3xl overflow-hidden border-2 border-stone-200 shadow-md hover:border-forest-800 transition-all flex flex-col justify-between">
            <div className="relative h-48 w-full bg-rose-50 flex items-center justify-center p-8">
              <div className="w-16 h-16 rounded-3xl bg-rose-100 text-rose-900 flex items-center justify-center border-2 border-rose-300 shadow-md">
                <Mail className="w-8 h-8" />
              </div>
            </div>
            <div className="p-6 space-y-3 flex-1 flex flex-col justify-between">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="font-display font-black text-xl text-stone-950">Daily Bunk Notes Mail Call</h3>
                  <span className="text-[10px] font-bold bg-rose-100 text-rose-900 px-2.5 py-0.5 rounded-full">1-CLICK PRINT</span>
                </div>
                <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
                  Staff enter bunk notes for campers, and directors print the day&apos;s notes in one click for counselor mail call. Parents cannot send notes from the portal yet.
                </p>
              </div>
              <Link href="/demo#bunk-notes" className="text-xs font-black text-rose-900 flex items-center gap-1 hover:underline pt-3">
                <span>See bunk notes →</span>
              </Link>
            </div>
          </div>

        </div>
      </section>

      {/* 3. LIVE CAMP SHOWCASE */}
      <section className="px-3 sm:px-6 lg:px-8 max-w-7xl mx-auto">
        <div className="bg-stone-950 text-white rounded-3xl p-6 sm:p-12 border-2 border-stone-800 shadow-2xl space-y-8">

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-stone-800 pb-6">
            <div className="space-y-1">
              <span className="font-mono text-xs font-bold text-amber-400 uppercase tracking-widest">
                LIVE CAMP PORTAL
              </span>
              <h3 className="font-display font-black text-2xl sm:text-4xl text-white">
                See what your camp&apos;s registration page looks like.
              </h3>
              <p className="text-xs sm:text-sm text-stone-400 leading-relaxed pt-2 max-w-2xl">
                Camp Hope is a sample camp, so its sessions and prices are made up. It shows the branded page your families would register from. Staff screens stay behind sign-in; see them in the product tour.
              </p>
            </div>
            <Link
              href="/demo"
              className="px-5 py-3 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-stone-950 font-black text-xs sm:text-sm shrink-0 flex items-center gap-1.5"
            >
              <span>Take the Product Tour</span>
              <ArrowRight className="w-4 h-4 stroke-[3]" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="p-6 rounded-2xl bg-stone-900 border border-stone-800 space-y-2">
              <b className="font-display font-black text-3xl sm:text-4xl text-emerald-400 block">$0 / mo</b>
              <span className="text-xs font-bold text-stone-300 block">What You Pay Off-Season</span>
              <p className="text-xs text-stone-400 leading-relaxed pt-1">
                Our published price, not a projection. Put your own camper count into the pricing calculator and compare it against what you pay your current vendor today.
              </p>
            </div>

            <div className="p-6 rounded-2xl bg-stone-900 border border-stone-800 space-y-2">
              <b className="font-display font-black text-3xl sm:text-4xl text-amber-400 block">2-Min Call</b>
              <span className="text-xs font-bold text-stone-300 block">Try a Volunteer Application</span>
              <p className="text-xs text-stone-400 leading-relaxed pt-1">
                Submit a volunteer application and see how reference details are collected for the camp director&apos;s manual review.
              </p>
            </div>

            <div className="p-6 rounded-2xl bg-stone-900 border border-stone-800 space-y-2">
              <b className="font-display font-black text-3xl sm:text-4xl text-sky-400 block">6 Tools</b>
              <span className="text-xs font-bold text-stone-300 block">Available to Authorized Staff</span>
              <p className="text-xs text-stone-400 leading-relaxed pt-1">
                Registration, check-in, nurse eMAR, canteen wallets, bunk notes, and the director workspace use the camp&apos;s live records with role-based access.
              </p>
            </div>
          </div>

        </div>
      </section>

      {/* 4. MIGRATION & ULTRACAMP TEARDOWN */}
      <section className="px-3 sm:px-6 lg:px-8 max-w-7xl mx-auto">
        <div className="bg-white rounded-3xl p-6 sm:p-12 border-2 border-stone-300 shadow-xl space-y-8">
          
          <div className="max-w-3xl space-y-2">
            <span className="eyebrow-pill bg-rose-100 text-rose-950 border border-rose-300">
              MIGRATION MADE SIMPLE
            </span>
            <h3 className="font-display font-black text-2xl sm:text-4xl text-stone-950">
              Upload last year&apos;s roster in minutes.
            </h3>
            <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
              Drop in your existing roster as an Excel or CSV file. CamperRoster guesses which column is which, shows you any rows that need fixing, and adds your families and campers, with an undo if something looks off. Need a hand? We help at no extra charge. New families register through your portal directly.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-4">
            <a href="/demo#walkthrough" className="btn-primary-agency text-xs sm:text-sm py-4 px-8">
              <FileSpreadsheet className="w-4 h-4" />
              <span>Ask About Moving Your Roster</span>
            </a>
            <Link href="/pricing" className="px-6 py-4 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 font-bold text-xs sm:text-sm text-center">
              Calculate Your Camp&apos;s Savings →
            </Link>
          </div>

        </div>
      </section>

      {/* 5. FAQ ACCORDION */}
      <section className="px-3 sm:px-6 lg:px-8 max-w-4xl mx-auto space-y-6">
        <div className="text-center space-y-2">
          <span className="font-mono text-xs font-bold uppercase text-stone-500 tracking-wider">FAQ</span>
          <h2 className="font-display font-black text-2xl sm:text-4xl text-stone-950">
            Frequently Asked Questions by Camp Directors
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

      {/* 6. BOTTOM CTA */}
      <section className="px-3 sm:px-6 lg:px-8 max-w-5xl mx-auto">
        <div className="bg-forest-950 text-white rounded-3xl p-8 sm:p-14 text-center space-y-6 shadow-2xl border-2 border-emerald-400">
          <span className="eyebrow-pill bg-emerald-400/20 text-emerald-300 border border-emerald-400/30">
            READY FOR SUMMER 2027?
          </span>
          <h2 className="font-display font-black text-3xl sm:text-5xl text-white">
            Launch your camp portal in 3 minutes.
          </h2>
          <p className="text-sm sm:text-base text-stone-300 max-w-xl mx-auto leading-relaxed">
            $0 setup, $0 off-season retainers, and free help moving your roster over. Join the modern standard for camp management.
          </p>
          <div className="pt-2 flex flex-col sm:flex-row justify-center gap-3">
            <Link
              href="/start"
              className="px-10 py-4 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-stone-950 font-black text-sm shadow-xl active:scale-98 transition-transform"
            >
              Create Camp Portal ($0 Setup) →
            </Link>
          </div>
        </div>
      </section>

    </main>
  );
}
