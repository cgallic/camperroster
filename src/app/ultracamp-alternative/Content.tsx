"use client";

import { useState } from "react";
import Link from "next/link";
import ProductShot from "@/components/ProductShot";
import FaqJsonLd from "@/components/FaqJsonLd";
import Image from "next/image";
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

export default function UltraCampAlternativePage() {
  const [openFaq, setOpenFaq] = useState<number | null>(null);

  const toggleFaq = (idx: number) => {
    setOpenFaq(openFaq === idx ? null : idx);
  };

  const faqs = [
    {
      q: "Why do summer camps switch from UltraCamp to CamperRoster?",
      a: "Camps switch to avoid setup fees and annual minimums, replace outdated desktop forms with mobile-first registration, organize staff reference reviews, and shorten opening-day check-in lines."
    },
    {
      q: "How does the CamperRoster $0 off-season pricing model compare to UltraCamp?",
      a: "UltraCamp charges a $299 setup fee, $4.00 per reservation with a $1,200 annual minimum whether or not you fill, and $199 to $399 to import your data. CamperRoster has no setup fee, no annual minimum and no import fee, and charges $0/month during your 7 to 9 off-season months. Camps only pay $3 per registered camper when parents actually register, with the first 25 campers free every camp year, with health records, eMAR and cabins included."
    },
    {
      q: "How do we move our roster over from UltraCamp?",
      a: "Export your camper and household records from UltraCamp as a spreadsheet and upload it on the Import a roster page. Check the column matches and your families and campers are on file in minutes. We help at no charge if you need it."
    },
    {
      q: "Does CamperRoster include health forms, or do we need CampDoc as well?",
      a: "CamperRoster includes a native, full-featured Health Lodge tablet eMAR system. Camp nurses schedule and log Breakfast, Lunch, Dinner, and Bedtime medications with timestamped records only health staff can see. There is no need for a separate CampDoc subscription or double parent logins."
    },
    {
      q: "How does volunteer reference tracking work?",
      a: "When a counselor or volunteer applies, CamperRoster collects one reference's name, phone, and email and keeps the director's manual review attached to the application. The director makes the call."
    },
    {
      q: "How does Sunday opening-day gate check-in work?",
      a: "Gate staff open the check-in screen on any phone or tablet, search the camper by name, and see their cabin, counselor and registration status. One tap confirms arrival."
    },
    {
      q: "Can parents split payments or set up monthly installment schedules?",
      a: "Yes. Families choose pay in full, two payments, or monthly at registration. Each installment gets a due date, and parents pay it by card through Stripe Checkout from the parent portal."
    },
    {
      q: "Is our camp's medical and financial data secure?",
      a: "Yes. CamperRoster is built on Supabase PostgreSQL with strict Row-Level Security (RLS). Health disclosures and medical files are isolated exclusively to authenticated Health Lodge medical staff. Payments are processed via PCI-DSS Level 1 certified Stripe infrastructure."
    }
  ];

  return (
    <main className="space-y-16 sm:space-y-24 pb-24 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-10">
      
      {/* 1. HERO SECTION */}
      <section className="text-center space-y-6 max-w-4xl mx-auto">
        <span className="eyebrow-pill bg-forest-100 text-forest-950 border border-forest-300">
          <Sparkles className="w-3.5 h-3.5 text-amber-700" />
          <span>THE MODERN ULTRACAMP ALTERNATIVE</span>
        </span>
        
        <h1 className="font-display font-black text-3xl sm:text-5xl lg:text-6xl text-stone-950 tracking-tight leading-[1.1]">
          Stop paying <span className="text-rose-700">before a single camper registers.</span> Upgrade to CamperRoster OS.
        </h1>
        
        <p className="text-base sm:text-xl text-stone-600 font-medium max-w-3xl mx-auto leading-relaxed">
          UltraCamp charges a $299 setup fee, a $1,200 annual minimum whether or not you fill, and $199–$399 to import your data, while forcing parents through old desktop forms. CamperRoster delivers mobile registration, volunteer reference tracking, and <b>$0/month in the off-season.</b>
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
            <span>Compare Your Costs vs UltraCamp →</span>
          </Link>
        </div>

        <div className="pt-4 flex flex-wrap justify-center items-center gap-6 text-xs font-bold text-stone-500">
          <span className="flex items-center gap-1.5 text-stone-800">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>$0 Setup, No Annual Minimum</span>
          </span>
          <span className="flex items-center gap-1.5 text-stone-800">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>Free Help Moving Your Roster</span>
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

      {/* 2. THE 4 CORE PAIN POINTS OF ULTRACAMP */}
      <section className="bg-stone-100 rounded-3xl p-6 sm:p-12 border border-stone-200 space-y-8">
        <div className="text-center max-w-2xl mx-auto space-y-2">
          <span className="font-mono text-xs font-bold uppercase text-rose-800 tracking-wider">LEGACY SHORTCOMINGS</span>
          <h2 className="font-display font-black text-2xl sm:text-4xl text-stone-950">
            Why Camp Directors Look for an UltraCamp Alternative
          </h2>
          <p className="text-xs sm:text-sm text-stone-600 font-medium">
            Today's parents register on their phones, and many directors would rather not pay setup fees and annual minimums before a single camper signs up.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white p-6 rounded-2xl border-2 border-stone-200 space-y-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-800 flex items-center justify-center font-black">1</div>
              <h3 className="font-display font-black text-lg text-stone-950">The $1,200 Minimum, Full or Not</h3>
            </div>
            <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
              UltraCamp bills a $1,200 annual minimum in reservation fees whether or not your sessions fill, on top of a $299 setup fee, $199–$399 to import your data, and about $20 a month in statement and gateway fees if you open a new merchant account with them.
            </p>
          </div>

          <div className="bg-white p-6 rounded-2xl border-2 border-stone-200 space-y-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-800 flex items-center justify-center font-black">2</div>
              <h3 className="font-display font-black text-lg text-stone-950">Registration Built for Phones</h3>
            </div>
            <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
              CamperRoster was built for phones first. Parents can finish the whole registration form on an iPhone or Android without pinching or zooming.
            </p>
          </div>

          <div className="bg-white p-6 rounded-2xl border-2 border-stone-200 space-y-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-800 flex items-center justify-center font-black">3</div>
              <h3 className="font-display font-black text-lg text-stone-950">40+ Hours of Volunteer Reference Phone Tag</h3>
            </div>
            <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
              Camp directors spend 40 to 60 hours every spring calling pastors and mentors to vet seasonal cabin counselors, with reference notes scattered across email and paper.
            </p>
          </div>

          <div className="bg-white p-6 rounded-2xl border-2 border-stone-200 space-y-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-800 flex items-center justify-center font-black">4</div>
              <h3 className="font-display font-black text-lg text-stone-950">Chaotic Sunday Opening-Day Check-In</h3>
            </div>
            <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
              Paper check-in sheets and missing immunization forms cause 30-minute vehicle traffic jams at the camp gate on opening Sunday.
            </p>
          </div>
        </div>
      </section>

      {/* 3. DEEP FEATURE-BY-FEATURE COMPARISON MATRIX */}
      <section className="space-y-6">
        <div className="text-center max-w-3xl mx-auto space-y-2">
          <span className="font-mono text-xs font-bold uppercase text-emerald-800 tracking-wider">COMPREHENSIVE TEARDOWN</span>
          <h2 className="font-display font-black text-2xl sm:text-4xl text-stone-950">
            UltraCamp vs CamperRoster Feature Comparison
          </h2>
          <p className="text-xs sm:text-sm text-stone-600 font-medium">
            See how CamperRoster replaces fragmented software subscriptions with a modern, all-in-one Camp OS.
          </p>
        </div>

        <div className="overflow-x-auto border-2 border-stone-200 rounded-3xl bg-white shadow-xl">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="bg-stone-100 text-stone-900 font-black border-b-2 border-stone-200">
              <tr>
                <th className="p-4 sm:p-5">Feature & Operational Dimension</th>
                <th className="p-4 sm:p-5 text-stone-600">UltraCamp</th>
                <th className="p-4 sm:p-5 bg-emerald-50 text-emerald-950 font-black">CamperRoster</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-200 text-stone-800">
              <tr>
                <td className="p-4 sm:p-5 font-bold">Setup Fee &amp; Annual Minimum</td>
                <td className="p-4 sm:p-5 text-rose-700 font-bold">$299 setup + $4/reservation, $1,200/yr minimum</td>
                <td className="p-4 sm:p-5 bg-emerald-50/50 text-emerald-900 font-black">$0 setup, no minimum, $0.00 / month off-season</td>
              </tr>
              <tr>
                <td className="p-4 sm:p-5 font-bold">Volunteer Staff Reference Checks</td>
                <td className="p-4 sm:p-5 text-stone-600">Manual Staff Calling (40+ hours)</td>
                <td className="p-4 sm:p-5 bg-emerald-50/50 text-emerald-900 font-black">Reference Details + Manual Review</td>
              </tr>
              <tr>
                <td className="p-4 sm:p-5 font-bold">Opening-Day Gate Drop-Off Check-In</td>
                <td className="p-4 sm:p-5 text-stone-600">Paper Clipboards (20–30 min delays)</td>
                <td className="p-4 sm:p-5 bg-emerald-50/50 text-emerald-900 font-black">Name Search Check-In on Any Phone</td>
              </tr>
              <tr>
                <td className="p-4 sm:p-5 font-bold">Health Lodge Medication Dispenser (eMAR)</td>
                <td className="p-4 sm:p-5 text-stone-600">Separate Health-Records Tool (e.g. CampDoc)</td>
                <td className="p-4 sm:p-5 bg-emerald-50/50 text-emerald-900 font-black">Built-in Tablet eMAR (Breakfast, Lunch, Dinner, Bedtime)</td>
              </tr>
              <tr>
                <td className="p-4 sm:p-5 font-bold">Daily Bunk Notes Mail Call</td>
                <td className="p-4 sm:p-5 text-stone-600">Separate Bunk-Notes Tool (e.g. Bunk1)</td>
                <td className="p-4 sm:p-5 bg-emerald-50/50 text-emerald-900 font-black">Staff-Entered Bunk Notes + One-Click Printing</td>
              </tr>
              <tr>
                <td className="p-4 sm:p-5 font-bold">Cashless Canteen Store POS</td>
                <td className="p-4 sm:p-5 text-stone-600">Requires Extra Proprietary Hardware</td>
                <td className="p-4 sm:p-5 bg-emerald-50/50 text-emerald-900 font-black">Runs on Any iPad/Phone + Prepaid Wallets With Every Sale Logged</td>
              </tr>
              <tr>
                <td className="p-4 sm:p-5 font-bold">Parent Authentication UX</td>
                <td className="p-4 sm:p-5 text-stone-600">Forgotten Password Resets Required</td>
                <td className="p-4 sm:p-5 bg-emerald-50/50 text-emerald-900 font-black">Shareable Registration Links</td>
              </tr>
              <tr>
                <td className="p-4 sm:p-5 font-bold">Historical Data Migration</td>
                <td className="p-4 sm:p-5 text-stone-600">Manual re-entry or paid onboarding</td>
                <td className="p-4 sm:p-5 bg-emerald-50/50 text-emerald-900 font-black">Upload Your Export, Done in Minutes</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* 4. FINANCIAL CASE STUDY: CAMP HOPE 2027 */}
      <section className="bg-stone-950 text-white rounded-3xl p-6 sm:p-12 border-2 border-stone-800 shadow-2xl space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-stone-800 pb-6">
          <div className="space-y-1">
            <span className="font-mono text-xs font-bold text-amber-400 uppercase tracking-widest">
              WORKED EXAMPLE: 350 CAMPERS
            </span>
            <h3 className="font-display font-black text-2xl sm:text-3xl text-white">
              A 350-Camper Camp's First Year, Priced Honestly
            </h3>
          </div>
          <Link
            href="/c/camphope"
            className="px-5 py-3 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-stone-950 font-black text-xs sm:text-sm shrink-0 flex items-center gap-1.5"
          >
            <span>Explore Camp Hope Demo Portal</span>
            <ArrowRight className="w-4 h-4 stroke-[3]" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="p-6 rounded-2xl bg-stone-900 border border-stone-800 space-y-2">
            <span className="text-xs font-bold text-stone-400 block">UltraCamp, First Year (350 campers)</span>
            <b className="font-display font-black text-3xl text-rose-400 block">~$1,898–$2,297</b>
            <p className="text-xs text-stone-400 leading-relaxed pt-1">
              $299 setup + $1,400 in reservation fees ($4 x 350, above the $1,200 minimum) + $199 to import your data ($598 if you need both imports). Published at ultracamp.com/pricing.
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-stone-900 border border-stone-800 space-y-2">
            <span className="text-xs font-bold text-stone-400 block">CamperRoster, Every Year (350 campers)</span>
            <b className="font-display font-black text-3xl text-emerald-400 block">$975 / year</b>
            <p className="text-xs text-stone-400 leading-relaxed pt-1">
              (350 - 25 free) x $3 = $975, covering registration, medical eMAR, cabins, and Bunk Notes. $0 setup, $0 import, no annual minimum.
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-emerald-950/40 border border-emerald-500/50 space-y-2">
            <span className="text-xs font-bold text-emerald-300 block">The Honest Difference</span>
            <b className="font-display font-black text-3xl text-emerald-400 block">LESS IN YEAR ONE AND AFTER</b>
            <p className="text-xs text-emerald-200/80 leading-relaxed pt-1">
              CamperRoster costs less in year one ($975 vs ~$1,898–$2,297) and every year after ($975 vs UltraCamp&apos;s $1,400 in reservation fees from year two). Health records, eMAR and cabins are included, with no setup fee or annual minimum.
            </p>
          </div>
        </div>
        <p className="text-xs text-stone-400">Card processing not included for either: UltraCamp&apos;s is about 2.5%, ours is Stripe&apos;s rate (2.9% + 30¢) with no extra fee.</p>
      </section>

      {/* 5. ROSTER MIGRATION BLUEPRINT */}
      <section className="bg-white rounded-3xl p-6 sm:p-12 border-2 border-stone-300 shadow-xl space-y-8">
        <div className="max-w-3xl space-y-2">
          <span className="eyebrow-pill bg-rose-100 text-rose-950 border border-rose-300">
            SEAMLESS DATA MIGRATION
          </span>
          <h3 className="font-display font-black text-2xl sm:text-4xl text-stone-950">
            How to Migrate from UltraCamp in 3 Simple Steps
          </h3>
          <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
            You don't need IT consultants. Upload your UltraCamp export as an Excel or CSV file and your roster is in, with an undo if something looks off.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="p-6 rounded-2xl bg-stone-50 border border-stone-200 space-y-2">
            <span className="font-mono text-xs font-bold text-forest-800 bg-forest-100 px-2.5 py-1 rounded-full">STEP 1</span>
            <h4 className="font-display font-black text-base text-stone-950 pt-2">Export from UltraCamp</h4>
            <p className="text-xs text-stone-600 leading-relaxed">
              Navigate to UltraCamp's report builder and export your camper and guardian records into a spreadsheet.
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-stone-50 border border-stone-200 space-y-2">
            <span className="font-mono text-xs font-bold text-forest-800 bg-forest-100 px-2.5 py-1 rounded-full">STEP 2</span>
            <h4 className="font-display font-black text-base text-stone-950 pt-2">Send It to Us</h4>
            <p className="text-xs text-stone-600 leading-relaxed">
              Email the export to director@camperroster.com. We work through it with you and move your families over by hand.
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-stone-50 border border-stone-200 space-y-2">
            <span className="font-mono text-xs font-bold text-forest-800 bg-forest-100 px-2.5 py-1 rounded-full">STEP 3</span>
            <h4 className="font-display font-black text-base text-stone-950 pt-2">Launch Your Branded Portal</h4>
            <p className="text-xs text-stone-600 leading-relaxed">
              Your camp portal is live with historical family records intact. Share registration links with parents for the next season.
            </p>
          </div>
        </div>

        <div className="pt-2 flex flex-col sm:flex-row gap-4">
          <a href="mailto:director@camperroster.com?subject=UltraCamp%20Roster%20Move" className="btn-primary-agency text-xs sm:text-sm py-4 px-8">
            <FileSpreadsheet className="w-4 h-4" />
            <span>Ask About Moving From UltraCamp</span>
          </a>
          <Link href="/pricing" className="px-6 py-4 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 font-bold text-xs sm:text-sm text-center">
            Calculate Your Camp's Savings →
          </Link>
        </div>
      </section>

      {/* RELATED PAGES */}
      <section className="rounded-3xl bg-stone-100 border border-stone-200 p-6 sm:p-10 space-y-2 text-sm text-stone-700 max-w-4xl mx-auto">
        <h2 className="font-display font-black text-xl text-stone-950">Keep comparing</h2>
        <p>Also looking at quote-based office software? See the <Link href="/campbrain-alternative" className="font-bold text-forest-900 underline underline-offset-4">CampBrain alternative</Link> and <Link href="/campminder-alternative" className="font-bold text-forest-900 underline underline-offset-4">CampMinder alternative</Link>. For a feature-by-feature view of the season, read about <Link href="/summer-camp-management-software" className="font-bold text-forest-900 underline underline-offset-4">summer camp management software</Link>.</p>
        <p>Related guide: <Link href="/blog/camp-software-off-season-fees" className="font-bold text-forest-900 underline underline-offset-4">why you pay for camp software in February</Link>.</p>
      </section>

      {/* 6. FAQ ACCORDION */}
      <section className="space-y-6 max-w-3xl mx-auto">
        <div className="text-center space-y-2">
          <span className="font-mono text-xs font-bold uppercase text-stone-500 tracking-wider">FAQ</span>
          <h2 className="font-display font-black text-2xl sm:text-4xl text-stone-950">
            Frequently Asked Questions on Switching from UltraCamp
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
        <span className="eyebrow-pill bg-emerald-400/20 text-emerald-300 border border-emerald-400/30">
          READY TO UPGRADE YOUR CAMP?
        </span>
        <h2 className="font-display font-black text-3xl sm:text-5xl text-white">
          Launch your camp portal in 3 minutes.
        </h2>
        <p className="text-sm sm:text-base text-stone-300 max-w-xl mx-auto leading-relaxed">
          $0 setup, no annual minimum, and free help moving your roster over from UltraCamp. Join the modern standard for camp management.
        </p>
        <div className="pt-2 flex flex-col sm:flex-row justify-center gap-3">
          <Link
            href="/start"
            className="px-10 py-4 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-stone-950 font-black text-sm shadow-xl active:scale-98 transition-transform"
          >
            Create Camp Portal ($0 Setup) →
          </Link>
        </div>
      </section>

    </main>
  );
}
