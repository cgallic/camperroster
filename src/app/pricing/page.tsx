"use client";

import { useState } from "react";
import Link from "next/link";
import { track } from "@/lib/track";
import WalkthroughForm from "@/components/WalkthroughForm";
import {
  Check,
  ArrowRight,
  Sparkles,
  Gift
} from "lucide-react";

type CheckoutPlan = "starter" | "pro";

export default function PricingAndRoiPage() {
  // Checkout wiring for the Starter and Pro cards. The button copy below is
  // unchanged; only the handler is new.
  //
  // The camp is resolved server-side from the session — this never sends a
  // camp id — and nothing here marks anything as paid. A signed-out director
  // gets sent to signup first and lands back on /billing with their plan.
  const [checkoutPending, setCheckoutPending] = useState<CheckoutPlan | null>(null);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);

  async function startCheckout(plan: CheckoutPlan) {
    track("checkout_clicked", { plan, source: "pricing" });
    setCheckoutError(null);
    setCheckoutPending(plan);
    try {
      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan }),
      });
      const data = await res.json().catch(() => ({}));

      if (res.status === 401) {
        // Not signed in yet: create the camp account, then continue to billing.
        window.location.href = `/signup?next=${encodeURIComponent(`/billing?plan=${plan}`)}`;
        return;
      }
      if (!res.ok || !data?.checkout_url) {
        setCheckoutError(
          data?.message || data?.error || "Could not start checkout. Nothing was charged."
        );
        setCheckoutPending(null);
        return;
      }
      window.location.href = data.checkout_url as string;
    } catch {
      setCheckoutError("Could not reach the server. Nothing was charged.");
      setCheckoutPending(null);
    }
  }

  const [camperCount, setCamperCount] = useState(350);
  const [staffCount, setStaffCount] = useState(30);
  const [currentSoftware, setCurrentSoftware] = useState<"ultracamp" | "campsite" | "google_forms">("ultracamp");

  // Competitor Calculations
  let competitorAnnualCost = 0;
  let competitorSetupFee = 0;
  let competitorName = "";

  if (currentSoftware === "ultracamp") {
    competitorName = "UltraCamp";
    // Published pricing (ultracamp.com/pricing.html, checked 2026-12-18): no monthly
    // subscription; $299 one-time setup; $4.00 per reservation with a $1,200 annual
    // minimum in reservation fees; $3.75 per reservation at 1,000-1,999. Card processing
    // (~2.5% on both sides) is left out of both totals.
    competitorAnnualCost = Math.max(1200, camperCount * (camperCount >= 1000 ? 3.75 : 4));
    competitorSetupFee = 299;
  } else if (currentSoftware === "campsite") {
    competitorName = "CampSite";
    // $249/mo, billed monthly (Software Advice listing); $249 x 12 if billed every month = ~$3,000/yr
    competitorAnnualCost = 3000;
    competitorSetupFee = 0;
  } else {
    competitorName = "Google Forms + Spreadsheets";
    // Hidden labor cost: 120 hours of manual data entry, reconciliation, and phone tag at $25/hr = $3,000 + lost medical forms
    competitorAnnualCost = 3000 + camperCount * 2;
    competitorSetupFee = 0;
  }

  // CamperRoster Pro Cost: $0 off-season retainer + $6 per camper registration (all-inclusive)
  const camperrosterAnnualCost = camperCount * 6;
  const camperrosterSetupFee = 0;

  const dollarSavings = competitorAnnualCost - camperrosterAnnualCost;

  return (
    <main className="space-y-16 sm:space-y-24 pb-24">
      
      {/* 1. HERO & POSITIONING */}
      <section className="pt-6 sm:pt-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto text-center space-y-4">
          <span className="eyebrow-pill bg-emerald-100 text-emerald-950 border border-emerald-300">
            <Sparkles className="w-3.5 h-3.5 text-emerald-800" />
            <span>THE $0 OFF-SEASON RETAINER GUARANTEE</span>
          </span>
          <h1 className="font-display font-black text-3xl sm:text-6xl text-stone-950 tracking-tight">
            Pay only when campers register. <span className="text-forest-800">$0/month in winter.</span>
          </h1>
          <p className="text-sm sm:text-xl text-stone-600 font-medium max-w-2xl mx-auto leading-relaxed">
            No setup fee, no annual minimum, and nothing to pay in the off-season. Get registration, health lodge eMAR, volunteer reference tracking, and bunk notes in one transparent platform.
          </p>
        </div>
      </section>

      {/* 2. INTERACTIVE ROI & SAVINGS SIMULATOR */}
      <section className="px-3 sm:px-6 lg:px-8">
        <div className="max-w-5xl mx-auto bg-white rounded-3xl p-6 sm:p-12 border-2 border-stone-300 shadow-2xl space-y-8 sm:space-y-10">
          
          <div className="border-b-2 border-stone-200 pb-6 text-center sm:text-left sm:flex sm:items-center sm:justify-between">
            <div>
              <span className="font-mono text-xs font-bold text-amber-800 uppercase tracking-widest bg-amber-100 px-3 py-1 rounded-full">
                INTERACTIVE COST SIMULATOR
              </span>
              <h2 className="font-display font-black text-2xl sm:text-4xl text-stone-950 mt-2">
                Simulate Your Camp&apos;s Annual Savings
              </h2>
            </div>
            <span className="text-xs sm:text-sm font-bold text-stone-500 mt-2 sm:mt-0 block">
Our own estimates — adjust the sliders with your real numbers
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            
            {/* CONTROLS (SLIDERS) */}
            <div className="lg:col-span-6 space-y-6">
              
              {/* Selector: Current Software */}
              <div className="space-y-2">
                <label className="text-xs sm:text-sm font-bold text-stone-800">Your Current System</label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setCurrentSoftware("ultracamp")}
                    className={`p-3 rounded-xl border-2 text-xs font-black transition-all cursor-pointer ${
                      currentSoftware === "ultracamp" ? "border-forest-900 bg-forest-50 text-forest-950 shadow-xs" : "border-stone-200 text-stone-700 bg-white"
                    }`}
                  >
                    UltraCamp
                  </button>
                  <button
                    type="button"
                    onClick={() => setCurrentSoftware("campsite")}
                    className={`p-3 rounded-xl border-2 text-xs font-black transition-all cursor-pointer ${
                      currentSoftware === "campsite" ? "border-forest-900 bg-forest-50 text-forest-950 shadow-xs" : "border-stone-200 text-stone-700 bg-white"
                    }`}
                  >
                    CampSite
                  </button>
                  <button
                    type="button"
                    onClick={() => setCurrentSoftware("google_forms")}
                    className={`p-3 rounded-xl border-2 text-xs font-black transition-all cursor-pointer ${
                      currentSoftware === "google_forms" ? "border-forest-900 bg-forest-50 text-forest-950 shadow-xs" : "border-stone-200 text-stone-700 bg-white"
                    }`}
                  >
                    Google Forms
                  </button>
                </div>
              </div>

              {/* Slider 1: Camper Count */}
              <div className="space-y-2">
                <div className="flex justify-between items-center text-xs sm:text-sm font-bold">
                  <span className="text-stone-800">Annual Registered Campers</span>
                  <span className="font-display font-black text-lg text-forest-900 bg-forest-100 px-3 py-0.5 rounded-lg">
                    {camperCount} campers
                  </span>
                </div>
                <input
                  type="range"
                  min="50"
                  max="1500"
                  step="25"
                  value={camperCount}
                  onChange={(e) => setCamperCount(Number(e.target.value))}
                  className="w-full accent-forest-900 h-2 bg-stone-200 rounded-lg cursor-pointer"
                />
                <div className="flex justify-between text-[11px] font-bold text-stone-400">
                  <span>50 (Small Church Camp)</span>
                  <span>750 (Mid-Sized)</span>
                  <span>1,500+ (Large)</span>
                </div>
              </div>

              {/* Slider 2: Seasonal Staff / Volunteers */}
              <div className="space-y-2">
                <div className="flex justify-between items-center text-xs sm:text-sm font-bold">
                  <span className="text-stone-800">Seasonal Counselors & Volunteers</span>
                  <span className="font-display font-black text-lg text-amber-900 bg-amber-100 px-3 py-0.5 rounded-lg">
                    {staffCount} staff
                  </span>
                </div>
                <input
                  type="range"
                  min="10"
                  max="150"
                  step="5"
                  value={staffCount}
                  onChange={(e) => setStaffCount(Number(e.target.value))}
                  className="w-full accent-amber-600 h-2 bg-stone-200 rounded-lg cursor-pointer"
                />
                <span className="text-[11px] text-stone-500 block font-medium">
                  Collects {staffCount} reference contacts (1 per applicant)
                </span>
              </div>

            </div>

            {/* RESULTS BOX (HIGH IMPACT SAVINGS CARD) */}
            <div className="lg:col-span-6 bg-stone-900 text-white rounded-2xl sm:rounded-3xl p-6 sm:p-8 space-y-6 shadow-xl border-2 border-stone-700">
              
              <div className="flex items-center justify-between border-b border-white/10 pb-4">
                <span className="font-mono text-xs font-bold text-emerald-400 uppercase tracking-widest">
                  YOUR ESTIMATED SAVINGS
                </span>
                <span className="text-xs text-stone-300 font-bold bg-white/10 px-2.5 py-1 rounded-full">
Estimate, not a quote
                </span>
              </div>

              <div className="grid grid-cols-2 gap-4">
                {dollarSavings >= 0 ? (
                  <div className="space-y-1">
                    <span className="text-xs text-stone-300 font-bold block">Annual Cash Saved</span>
                    <b className="font-display font-black text-3xl sm:text-4xl text-emerald-400 block">
                      ${dollarSavings.toLocaleString()}
                    </b>
                    <span className="text-[11px] text-stone-400 block">vs {competitorName}</span>
                  </div>
                ) : (
                  <div className="space-y-1">
                    <span className="text-xs text-stone-300 font-bold block">vs {competitorName}</span>
                    <p className="text-xs text-stone-200 font-medium leading-relaxed">
                      {currentSoftware === "ultracamp"
                        ? "UltraCamp's per-camper fee is lower at this size"
                        : `${competitorName} comes out lower at this size`}; CamperRoster includes health records, eMAR and cabins with no setup fee or annual minimum.
                    </p>
                  </div>
                )}

                <div className="space-y-1">
                  <span className="text-xs text-stone-300 font-bold block">References to Review</span>
                  <b className="font-display font-black text-3xl sm:text-4xl text-amber-400 block">
                    {staffCount}
                  </b>
                  <span className="text-[11px] text-stone-400 block">One per applicant, reviewed by your director</span>
                </div>
              </div>

              <div className="space-y-2 pt-4 border-t border-white/10 text-xs text-stone-300 font-medium">
                <div className="flex justify-between">
                  <span>{competitorName} {currentSoftware === "campsite" ? "($249/mo × 12, if billed every month)" : "(our estimate, list pricing varies)"}:</span>
                  <span className={`font-bold text-rose-400 ${dollarSavings >= 0 ? "line-through" : ""}`}>${competitorAnnualCost.toLocaleString()}/yr</span>
                </div>
                <div className="flex justify-between">
                  <span>CamperRoster Pro All-Inclusive:</span>
                  <span className="font-bold text-emerald-400">${camperrosterAnnualCost.toLocaleString()}/yr ($0 off-season)</span>
                </div>
                <div className="flex justify-between">
                  <span>Setup / Onboarding Fee:</span>
                  <span className="font-bold text-emerald-400">$0{competitorSetupFee > 0 ? ` (Save $${competitorSetupFee.toLocaleString()})` : ""}</span>
                </div>
                {currentSoftware === "ultracamp" && (
                  <p className="text-[11px] text-stone-400">Card processing not included for either; both are about 2.5%.</p>
                )}
              </div>

              <Link
                href="/start"
                className="w-full py-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-stone-950 font-black text-sm flex items-center justify-center gap-2 shadow-lg transition-transform active:scale-98"
              >
                <span>Claim Your UltraCamp Switcher Offer</span>
                <ArrowRight className="w-4 h-4 stroke-[3]" />
              </Link>

            </div>

          </div>
        </div>
      </section>

      {/* 3. THE GRAND SLAM OFFERS (3 SIMPLE TIERS) */}
      <section className="px-3 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto space-y-12">
          
          <div className="text-center max-w-2xl mx-auto space-y-2">
            <span className="eyebrow-pill bg-forest-100 text-forest-900 border border-forest-200">
              TRANSPARENT PACKAGING
            </span>
            <h2 className="font-display font-black text-3xl sm:text-5xl text-stone-950">
              Simple, Predictable Pricing
            </h2>
            <p className="text-sm sm:text-base text-stone-600 font-medium">
              No contracts, no winter retainers, and zero setup fees.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            
            {/* TIER 1: STARTER */}
            <div className="bg-white rounded-3xl p-8 border-2 border-stone-200 shadow-md space-y-6 flex flex-col justify-between">
              <div className="space-y-4">
                <div className="space-y-1">
                  <span className="font-mono text-xs font-bold uppercase text-stone-500 tracking-wider">STARTER</span>
                  <h3 className="font-display font-black text-2xl text-stone-950">Pay-As-You-Go</h3>
                  <p className="text-xs text-stone-500 leading-relaxed">
                    Perfect for small church retreats and weekend camps upgrading from Google Forms.
                  </p>
                </div>

                <div className="pt-2">
                  <div className="flex items-baseline gap-1">
                    <span className="font-display font-black text-4xl text-stone-950">$4.00</span>
                    <span className="text-xs font-bold text-stone-500">/ registered camper</span>
                  </div>
                  <span className="text-xs font-bold text-emerald-800 bg-emerald-50 px-2.5 py-0.5 rounded-md inline-block mt-1">
                    $0/month in the off-season
                  </span>
                </div>

                <ul className="space-y-3 pt-4 border-t border-stone-100 text-xs font-bold text-stone-700">
                  <li className="flex items-center gap-2"><Check className="w-4 h-4 text-emerald-600" /> 5-Step Camper Registration Wizard</li>
                  <li className="flex items-center gap-2"><Check className="w-4 h-4 text-emerald-600" /> Shareable Registration Links</li>
                  <li className="flex items-center gap-2"><Check className="w-4 h-4 text-emerald-600" /> Pay-in-Full, Two-Payment, or Monthly Plans</li>
                  <li className="flex items-center gap-2"><Check className="w-4 h-4 text-emerald-600" /> Director Command Center</li>
                  <li className="flex items-center gap-2"><Check className="w-4 h-4 text-emerald-600" /> Standard 2.5% + $1.50 Card Processing</li>
                </ul>
              </div>

              <button
                type="button"
                onClick={() => startCheckout("starter")}
                disabled={checkoutPending !== null}
                className="w-full py-3.5 rounded-xl bg-stone-900 hover:bg-stone-950 disabled:opacity-60 text-white font-extrabold text-xs text-center"
              >
                Get Started Free →
              </button>
            </div>

            {/* TIER 2: PRO */}
            <div className="bg-stone-950 text-white rounded-3xl p-8 border-2 border-emerald-400 shadow-2xl space-y-6 flex flex-col justify-between relative">
              <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 bg-amber-400 text-stone-950 font-black text-[11px] uppercase tracking-widest px-4 py-1 rounded-full shadow-md">
BUILT TO REPLACE ULTRACAMP
              </div>

              <div className="space-y-4 pt-2">
                <div className="space-y-1">
                  <span className="font-mono text-xs font-bold uppercase text-amber-300 tracking-wider">PRO OPERATIONS</span>
                  <h3 className="font-display font-black text-2xl text-white">All-In-One Camp OS</h3>
                  <p className="text-xs text-stone-300 leading-relaxed">
                    The complete operational replacement for UltraCamp, CampDoc, Square, and Bunk1.
                  </p>
                </div>

                <div className="pt-2">
                  <div className="flex items-baseline gap-1">
                    <span className="font-display font-black text-4xl text-white">$6.00</span>
                    <span className="text-xs font-bold text-stone-400">/ registered camper</span>
                  </div>
                  <span className="text-xs font-bold text-emerald-400 bg-emerald-400/10 px-2.5 py-0.5 rounded-md inline-block mt-1">
                    $0/month in the off-season
                  </span>
                </div>

                <ul className="space-y-3 pt-4 border-t border-white/10 text-xs font-bold text-stone-200">
                  <li className="flex items-center gap-2"><Check className="w-4 h-4 text-emerald-400" /> Everything in Starter</li>
                  <li className="flex items-center gap-2"><Check className="w-4 h-4 text-amber-400" /> <b>Volunteer Reference Tracking</b></li>
                  <li className="flex items-center gap-2"><Check className="w-4 h-4 text-sky-400" /> <b>Health Lodge eMAR Dispenser</b></li>
                  <li className="flex items-center gap-2"><Check className="w-4 h-4 text-purple-400" /> <b>Cashless Canteen POS Register</b></li>
                  <li className="flex items-center gap-2"><Check className="w-4 h-4 text-emerald-400" /> <b>Bunk Notes One-Click Printing</b></li>
                  <li className="flex items-center gap-2"><Check className="w-4 h-4 text-emerald-400" /> <b>Opening-Day Gate Check-In</b></li>
                  <li className="flex items-center gap-2"><Check className="w-4 h-4 text-emerald-400" /> <b>Help Moving Your Roster Over</b></li>
                </ul>
              </div>

              <button
                type="button"
                onClick={() => startCheckout("pro")}
                disabled={checkoutPending !== null}
                className="w-full py-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-stone-950 font-black text-sm text-center shadow-lg active:scale-98"
              >
                Switch to Pro ($0 Setup) →
              </button>
            </div>

            {/* TIER 3: ENTERPRISE / MULTI-CAMP */}
            <div className="bg-white rounded-3xl p-8 border-2 border-stone-200 shadow-md space-y-6 flex flex-col justify-between">
              <div className="space-y-4">
                <div className="space-y-1">
                  <span className="font-mono text-xs font-bold uppercase text-stone-500 tracking-wider">NETWORK</span>
                  <h3 className="font-display font-black text-2xl text-stone-950">Multi-Camp Network</h3>
                  <p className="text-xs text-stone-500 leading-relaxed">
                    For denominations, diocese networks, and multi-location camp organizations.
                  </p>
                </div>

                <div className="pt-2">
                  <div className="flex items-baseline gap-1">
                    <span className="font-display font-black text-3xl text-stone-950">Custom Volume</span>
                  </div>
                  <span className="text-xs font-bold text-stone-600 bg-stone-100 px-2.5 py-0.5 rounded-md inline-block mt-1">
                    Volume rate discounts for 1,500+ campers
                  </span>
                </div>

                <ul className="space-y-3 pt-4 border-t border-stone-100 text-xs font-bold text-stone-700">
                  <li className="flex items-center gap-2"><Check className="w-4 h-4 text-emerald-600" /> Everything in Pro</li>
                  <li className="flex items-center gap-2"><Check className="w-4 h-4 text-emerald-600" /> Volume Pricing for Each Camp</li>
                  <li className="flex items-center gap-2"><Check className="w-4 h-4 text-emerald-600" /> Dedicated Account Manager & Migration Help</li>
                </ul>
              </div>

              <a href="#walkthrough" className="w-full py-3.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-900 font-extrabold text-xs text-center">
                Contact Sales →
              </a>
            </div>

          </div>

          {checkoutError && (
            <p className="max-w-2xl mx-auto text-center text-xs font-bold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-4 py-3">
              {checkoutError}
            </p>
          )}
        </div>
      </section>

      {/* 4. THE ULTRACAMP SWITCHER GRAND SLAM OFFER */}
      <section className="px-3 sm:px-6 lg:px-8">
        <div className="max-w-5xl mx-auto rounded-3xl bg-amber-50 border-2 border-amber-300 p-8 sm:p-12 space-y-6 shadow-md">
          <div className="flex items-center gap-3">
            <Gift className="w-8 h-8 text-amber-700" />
            <div>
              <span className="font-mono text-xs font-bold uppercase text-amber-900 tracking-wider block">
                SPECIAL SWITCHER PACKAGE
              </span>
              <h3 className="font-display font-black text-2xl sm:text-3xl text-stone-950">
                The 2027 UltraCamp Switcher Guarantee
              </h3>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs sm:text-sm font-bold text-stone-800">
            <div className="p-4 rounded-xl bg-white border border-amber-200 flex items-start gap-3">
              <Check className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <b>$0 Data Migration</b>: Send us your UltraCamp or spreadsheet export and we move your roster over with you at no charge. Automatic imports are not available yet.
              </div>
            </div>
            <div className="p-4 rounded-xl bg-white border border-amber-200 flex items-start gap-3">
              <Check className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <b>Volunteer References Organized</b>: Each volunteer application collects one reference, and your director reviews and approves it in the dashboard.
              </div>
            </div>
            <div className="p-4 rounded-xl bg-white border border-amber-200 flex items-start gap-3">
              <Check className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <b>Opening Day Support</b>: We stay on with you through setup and your first check-in day, not just through the sale.
              </div>
            </div>
            <div className="p-4 rounded-xl bg-white border border-amber-200 flex items-start gap-3">
              <Check className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <b>Zero Winter Retainers</b>: You pay nothing in months when no campers register.
              </div>
            </div>
          </div>

          <div className="pt-2 text-center sm:text-left">
            <Link
              href="/start"
              className="inline-flex items-center gap-2 px-8 py-4 rounded-xl bg-stone-950 hover:bg-stone-900 text-white font-black text-sm shadow-md"
            >
              <span>Switch to CamperRoster Today ($0 Setup)</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>

      <section id="walkthrough" className="px-3 sm:px-6 lg:px-8 scroll-mt-24">
        <div className="max-w-3xl mx-auto bg-forest-950 rounded-3xl p-6 sm:p-12 space-y-5 text-center border-2 border-emerald-400 shadow-2xl">
          <h2 className="font-display font-black text-2xl sm:text-4xl text-white">Have a question about your camp?</h2>
          <p className="text-sm text-stone-300 max-w-xl mx-auto">
            Tell us a little about your camp and what you want to know. We answer by email, usually the same day. Or <Link href="/help" className="underline font-bold text-white">read the how-to guides</Link> and open the demo camp yourself.
          </p>
          <WalkthroughForm source="pricing" tone="dark" />
        </div>
      </section>

    </main>
  );
}
