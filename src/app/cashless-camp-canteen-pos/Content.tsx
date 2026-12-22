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
    "q": "What hardware is required to run the CamperRoster Canteen POS?",
    "a": "No proprietary hardware or special credit card terminals are required. The Canteen POS runs in any modern browser on an iPad, tablet, smartphone, or laptop."
  },
  {
    "q": "Can a camper spend more than is in their wallet?",
    "a": "No. The register blocks any charge larger than the camper's remaining balance, so a wallet can never go below zero."
  },
  {
    "q": "How do staff ring up a sale?",
    "a": "Search the camper by name, type the sale total and what was bought, and confirm. The new balance shows right away and the charge is saved to the camper's wallet history."
  },
  {
    "q": "Can we see what each camper bought?",
    "a": "Yes. Every charge is stored with its amount, the note staff typed, and who rang it up, so you can answer a parent's question about spending without digging through a paper ledger."
  }
];

  return (
    <main className="space-y-16 sm:space-y-24 pb-24 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-10">
      
      {/* 1. HERO SECTION */}
      <section className="text-center space-y-6 max-w-4xl mx-auto">
        <span className="eyebrow-pill bg-forest-100 text-forest-950 border border-forest-300">
          <Sparkles className="w-3.5 h-3.5 text-amber-700" />
          <span>CASHLESS CAMP STORE</span>
        </span>
        
        <h1 className="font-display font-black text-3xl sm:text-5xl lg:text-6xl text-stone-950 tracking-tight leading-[1.1]">
          Camp POS for the Canteen: No Cash, No Paper Ledger.
        </h1>
        
        <p className="text-base sm:text-xl text-stone-600 font-medium max-w-3xl mx-auto leading-relaxed">
          Eliminate lost cash and paper camp bank ledgers. Staff find the camper by name, charge their wallet, and every sale is logged.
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
            <span>Find Campers by Name in Seconds</span>
          </span>
          <span className="flex items-center gap-1.5 text-stone-800">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>Every Sale Logged to the Wallet</span>
          </span>
          <span className="flex items-center gap-1.5 text-stone-800">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>Wallets Can&apos;t Go Below Zero</span>
          </span>
        </div>
      </section>

      {/* REAL PRODUCT SCREEN */}
      <section className="max-w-5xl mx-auto space-y-4">
        <ProductShot name="pos" alt="Camp canteen register showing camper wallet balances and a sale in progress" caption="The canteen register in the demo camp: pick a camper, charge their wallet, done." />
        <p className="text-center text-sm font-bold">
          <Link href="/demo" className="text-forest-900 underline underline-offset-4 hover:text-forest-700">See every screen in the product tour →</Link>
        </p>
      </section>

      {/* 2. AT THE COUNTER */}
      <section className="grid grid-cols-1 lg:grid-cols-[1fr_1.2fr] gap-8 items-start">
        <div className="space-y-3">
          <span className="font-mono text-xs font-bold uppercase text-forest-800 tracking-wider">AT THE COUNTER</span>
          <h2 className="font-display font-black text-2xl sm:text-4xl text-stone-950">
            Ringing Up a Sale on the Camp Canteen POS
          </h2>
          <p className="text-sm text-stone-600 leading-relaxed">
            Twenty campers are in line after rest hour. The counselor at the register has a tablet and a box of freeze pops. Here is the whole sale.
          </p>
        </div>
        <ol className="space-y-3">
          <li className="flex gap-4 p-4 rounded-xl bg-white border border-stone-200"><b className="font-mono text-forest-800">1</b><span className="text-sm text-stone-700">Type the first few letters of the camper&apos;s name. Their wallet and available balance appear.</span></li>
          <li className="flex gap-4 p-4 rounded-xl bg-white border border-stone-200"><b className="font-mono text-forest-800">2</b><span className="text-sm text-stone-700">Enter the sale total and a short receipt note, like &ldquo;2 freeze pops, 1 postcard.&rdquo; The note is required, so every charge says what was bought.</span></li>
          <li className="flex gap-4 p-4 rounded-xl bg-white border border-stone-200"><b className="font-mono text-forest-800">3</b><span className="text-sm text-stone-700">Press Charge. The new balance shows on screen right away, and the charge is saved to that camper&apos;s wallet history with who rang it up.</span></li>
        </ol>
      </section>

      {/* 3. GUARDRAILS */}
      <section className="bg-stone-100 rounded-3xl p-6 sm:p-12 border border-stone-200 space-y-6">
        <h2 className="font-display font-black text-2xl sm:text-3xl text-stone-950">Built-in limits at the register</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-5 rounded-2xl bg-white border border-stone-200 space-y-2">
            <ShieldCheck className="w-5 h-5 text-forest-800" />
            <b className="block text-sm text-stone-950">No negative balances</b>
            <p className="text-xs text-stone-600 leading-relaxed">A charge larger than what the camper has left is refused, so you never send a parent a bill for candy.</p>
          </div>
          <div className="p-5 rounded-2xl bg-white border border-stone-200 space-y-2">
            <Zap className="w-5 h-5 text-forest-800" />
            <b className="block text-sm text-stone-950">No double charges</b>
            <p className="text-xs text-stone-600 leading-relaxed">If the camp Wi-Fi drops mid-tap and the counselor presses Charge again, the same sale is not saved twice.</p>
          </div>
          <div className="p-5 rounded-2xl bg-white border border-stone-200 space-y-2">
            <Users className="w-5 h-5 text-forest-800" />
            <b className="block text-sm text-stone-950">Only your staff</b>
            <p className="text-xs text-stone-600 leading-relaxed">Counselors and staff roles can use the register; it only shows campers registered at your camp. A single charge is capped at $1,000.</p>
          </div>
        </div>
      </section>

      {/* 4. DEPOSITS AND LEFTOVERS, HONESTLY */}
      <section className="max-w-3xl mx-auto space-y-6">
        <h2 className="font-display font-black text-2xl sm:text-3xl text-stone-950">Deposits and leftover balances</h2>
        <div className="space-y-4 text-sm text-stone-700 leading-relaxed">
          <p>
            <b className="text-stone-950">Parent deposits.</b> Parents cannot add money to a wallet from the family portal yet, and the register itself only takes charges. Most camps collect canteen money the way they already do, for example as a set amount alongside the session fee. Talk to us at setup about loading those opening balances onto each wallet.
          </p>
          <p>
            <b className="text-stone-950">Checking a balance.</b> The camper&apos;s canteen balance shows on the check-in screen, so the gate staff can answer a parent at drop-off or pickup.
          </p>
          <p>
            <b className="text-stone-950">What is left at the end of the week.</b> CamperRoster does not refund, donate, or roll over leftover money on its own. The balance stays on the camper&apos;s wallet record, and you settle it with the family under your own policy.
          </p>
        </div>
        <p className="text-xs text-stone-500">The canteen is a switch in Camp settings. Camps that do not run a store can turn it off.</p>
      </section>

      {/* 5. RELATED */}
      <section className="rounded-3xl bg-white border-2 border-stone-200 p-6 sm:p-10 space-y-2 text-sm text-stone-700">
        <p>The register is one screen in a larger system. See how it fits into <Link href="/summer-camp-management-software" className="font-bold text-forest-900 underline underline-offset-4">summer camp management software</Link>, or how balances show up at <Link href="/camp-check-in-software" className="font-bold text-forest-900 underline underline-offset-4">camp check-in</Link>.</p>
        <p>Related guide: <Link href="/blog/camp-software-off-season-fees" className="font-bold text-forest-900 underline underline-offset-4">what camp software really costs in the off-season</Link>.</p>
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
          Put the cash box away this summer.
        </h2>
        <p className="text-sm sm:text-base text-stone-300 max-w-xl mx-auto leading-relaxed">
          The canteen register is included in the $3-per-camper price, with no card reader to rent. Try it in the demo camp first.
        </p>
        <div className="pt-2 flex flex-col sm:flex-row justify-center gap-3">
          <Link
            href="/start"
            className="px-10 py-4 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-stone-950 font-black text-sm shadow-xl active:scale-98 transition-transform"
          >
            Start Your Camp ($0 Setup) →
          </Link>
          <Link
            href="/demo"
            className="px-10 py-4 rounded-xl bg-white/10 hover:bg-white/20 text-white font-black text-sm"
          >
            See the Register in the Demo
          </Link>
        </div>
      </section>

    </main>
  );
}
