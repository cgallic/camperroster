"use client";

import { useState } from "react";
import Link from "next/link";
import ProductShot from "@/components/ProductShot";
import FaqJsonLd from "@/components/FaqJsonLd";
import TryDemoButton from "@/components/TryDemoButton";
import { ArrowRight, ChevronDown, Clock, ClipboardCheck, Pill, BedDouble, Wallet, DoorOpen } from "lucide-react";

const timeline = [
  {
    when: "Two weeks out",
    icon: ClipboardCheck,
    title: "Chase missing paperwork while there is still time",
    text: "The Documents screen lists who is missing what, one row per family, the most behind first. Medical forms, insurance cards and waivers that parents uploaded during registration sit in a review queue where you approve them or send them back with a reason. Clearances that expire before camp show up early, so you are not finding out at the gate."
  },
  {
    when: "The week before",
    icon: BedDouble,
    title: "Settle cabins and print the rosters",
    text: "Campers are placed into cabins for you by grade and gender, up to the cap you set for each cabin. You fix the exceptions: the two friends who asked to bunk together, the camper who moved up a grade. Anyone waiting for a spot is on the waitlist, and you move the next family in when a spot opens. Each counselor sees their own cabin roster on their phone."
  },
  {
    when: "Arrival morning",
    icon: Pill,
    title: "Medications go straight into the nurse's log",
    text: "Parents already entered medications, allergies and doctor details in the health profile when they registered. When a family hands over a bag of pills at the health table, the nurse checks it against the profile and adds the medication order (dose, route, times each day, start and end dates) to the eMAR. From the first meal on, the dose list is waiting."
  },
  {
    when: "At the gate",
    icon: DoorOpen,
    title: "Search, confirm, check in",
    text: "Gate staff search by camper name or cabin. The camper's card shows their cabin, counselor, registration status and canteen balance. One tap on Confirm check-in stamps the time. Because registration status is on the card, a family whose registration is not finished gets caught at the gate, not after dinner."
  },
  {
    when: "First afternoon",
    icon: Wallet,
    title: "The canteen is open and the money is already there",
    text: "Parents loaded canteen money when they registered, so the camp store opens on day one with balances in place. Staff search the camper, enter the sale and a note, and charge the wallet. A charge cannot go over what the camper has left."
  }
];

const staffing = [
  { role: "Gate staff", job: "Search a name, check the cabin and registration status, tap Confirm check-in.", screen: "Check-in" },
  { role: "Nurse", job: "Check meds against the health profile, enter medication orders, review allergies.", screen: "Health profiles and eMAR" },
  { role: "Registrar", job: "Clear the last documents in the review queue, take cash or check payments.", screen: "Documents and Finance" },
  { role: "Counselors", job: "Meet their cabin with the roster already on their phone.", screen: "Counselor roster" }
];

export default function CampCheckInContent() {
  const [openFaq, setOpenFaq] = useState<number | null>(null);

  const faqs = [
    {
      q: "What does camp check-in software do on arrival day?",
      a: "It replaces the clipboard and the alphabetized folder. Gate staff search a camper by name or cabin, see their cabin, counselor, registration status and canteen balance, and tap Confirm check-in, which records the time. Directors see who has arrived and who has not."
    },
    {
      q: "Do we need special hardware or scanners for check-in?",
      a: "No. Check-in runs in a web browser on any phone, tablet or laptop your staff already have. It needs an internet connection, such as camp Wi-Fi or a phone hotspot at the gate."
    },
    {
      q: "Can volunteers run check-in without seeing health records?",
      a: "Yes. The Staff role gets check-in, the counselor roster and the canteen. Health profiles and the medication log are limited to directors and nurses, so a church volunteer at the gate does not see a camper's medical details."
    },
    {
      q: "How do medications collected at check-in get into the eMAR?",
      a: "Parents list medications in the health profile during registration. At the health table the nurse checks what the family hands over against that list and adds each medication order to the eMAR with dose, route and times. The dose list for each meal is then ready."
    },
    {
      q: "Is church camp check-in different from a regular camp?",
      a: "The flow is the same. What church camps usually add is volunteer paperwork: clearances and background checks for adult volunteers. CamperRoster tracks those alongside camper documents, so both are settled before arrival day."
    },
    {
      q: "What does check-in cost?",
      a: "Check-in is included. CamperRoster is $3 per registered camper, with the first 25 campers free each camp year, no setup fee and no monthly minimum."
    }
  ];

  return (
    <main className="space-y-16 sm:space-y-24 pb-24 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-10">
      {/* HERO */}
      <section className="text-center space-y-6 max-w-4xl mx-auto">
        <span className="eyebrow-pill bg-forest-100 text-forest-950 border border-forest-300">
          <Clock className="w-3.5 h-3.5 text-amber-700" />
          <span>ARRIVAL DAY, WITHOUT THE CLIPBOARD</span>
        </span>

        <h1 className="font-display font-black text-3xl sm:text-5xl lg:text-6xl text-stone-950 tracking-tight leading-[1.1]">
          Camp check-in software that has arrival day ready before the first car pulls in.
        </h1>

        <p className="text-base sm:text-xl text-stone-600 font-medium max-w-3xl mx-auto leading-relaxed">
          A smooth gate is decided weeks earlier. When registration, health forms, cabins and canteen money all live in one place, check-in is a name search and one tap. CamperRoster is built for church camps and small camps running that day with volunteers.
        </p>

        <div className="pt-2 flex flex-col sm:flex-row justify-center items-center gap-3.5">
          <Link
            href="/start"
            className="px-8 py-4 rounded-xl bg-forest-900 hover:bg-forest-950 text-white font-black text-sm flex items-center justify-center gap-2 shadow-xl active:scale-98 transition-transform w-full sm:w-auto"
          >
            <span>Set Up Your Camp ($0 Setup)</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
          <TryDemoButton next="/admin/checkin" source="checkin_lp_hero" label="Try check-in in the demo camp" />
        </div>
      </section>

      {/* PRODUCT SHOT */}
      <section className="max-w-5xl mx-auto space-y-4">
        <ProductShot name="checkin" alt="CamperRoster gate check-in screen showing a camper's cabin, counselor, registration status and canteen balance" caption="Gate check-in in the demo camp." />
      </section>

      {/* TIMELINE */}
      <section className="space-y-8">
        <div className="text-center max-w-3xl mx-auto space-y-2">
          <span className="font-mono text-xs font-bold uppercase text-forest-800 tracking-wider">THE CAMP ARRIVAL DAY CHECK-IN, WORKED BACKWARD</span>
          <h2 className="font-display font-black text-2xl sm:text-4xl text-stone-950">
            Five things that are already done when check-in software is doing its job
          </h2>
          <p className="text-xs sm:text-sm text-stone-600 font-medium">
            Most arrival-day lines come from work that was not finished: a missing form, a cabin nobody assigned, a medication nobody wrote down. Here is the order we would settle them in.
          </p>
        </div>

        <ol className="relative border-l-2 border-forest-200 ml-3 sm:ml-6 space-y-8">
          {timeline.map((step) => {
            const Icon = step.icon;
            return (
              <li key={step.title} className="pl-8 sm:pl-10 relative">
                <span className="absolute -left-[17px] top-1 w-8 h-8 rounded-full bg-forest-900 text-white flex items-center justify-center">
                  <Icon className="w-4 h-4" />
                </span>
                <span className="font-mono text-xs font-bold uppercase text-amber-800 tracking-wider">{step.when}</span>
                <h3 className="font-display font-black text-lg sm:text-xl text-stone-950 mt-1">{step.title}</h3>
                <p className="text-sm text-stone-600 leading-relaxed mt-2 max-w-3xl">{step.text}</p>
              </li>
            );
          })}
        </ol>

        <p className="text-xs sm:text-sm text-stone-600 max-w-3xl">
          More on the health side in <Link href="/camp-health-records-software" className="font-bold text-forest-800 underline">camp health records software</Link>, and on the store in <Link href="/cashless-camp-canteen-pos" className="font-bold text-forest-800 underline">cashless camp canteen POS</Link>.
        </p>
      </section>

      {/* WHO STANDS WHERE */}
      <section className="bg-stone-100 rounded-3xl p-6 sm:p-12 border border-stone-200 space-y-6">
        <div className="max-w-3xl space-y-2">
          <span className="font-mono text-xs font-bold uppercase text-rose-800 tracking-wider">STAFFING THE TABLES</span>
          <h2 className="font-display font-black text-2xl sm:text-4xl text-stone-950">Who stands where, and what they see</h2>
          <p className="text-xs sm:text-sm text-stone-600 font-medium">
            Each person gets a role with the screens their job needs. A volunteer at the gate does not get the medication log, and a counselor only sees their own cabin.
          </p>
        </div>
        <div className="overflow-x-auto border-2 border-stone-200 rounded-2xl bg-white">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="bg-stone-50 text-stone-900 font-black border-b-2 border-stone-200">
              <tr>
                <th className="p-4">Station</th>
                <th className="p-4">What they do</th>
                <th className="p-4">Screen</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-200 text-stone-800">
              {staffing.map((row) => (
                <tr key={row.role}>
                  <td className="p-4 font-bold">{row.role}</td>
                  <td className="p-4 text-stone-600">{row.job}</td>
                  <td className="p-4 font-semibold text-forest-900">{row.screen}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* CHURCH CAMP NOTE */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="p-6 sm:p-8 rounded-2xl bg-white border-2 border-stone-200 space-y-3">
          <h2 className="font-display font-black text-xl sm:text-2xl text-stone-950">Church camp check-in with a volunteer crew</h2>
          <p className="text-sm text-stone-600 leading-relaxed">
            Church camps often run arrival day with parents and youth leaders who have never seen the system. The check-in screen is a search box and a button, so a five-minute walkthrough in the parking lot is usually enough. Invite each volunteer by email with the Staff role and they sign in on their own phone.
          </p>
          <p className="text-sm text-stone-600 leading-relaxed">
            Adult volunteers need their own paperwork settled too. Applications, references and clearances live in the same system, so you can see before the weekend who is cleared to serve.
          </p>
        </div>
        <div className="p-6 sm:p-8 rounded-2xl bg-white border-2 border-stone-200 space-y-3">
          <h2 className="font-display font-black text-xl sm:text-2xl text-stone-950">If you are coming from paper</h2>
          <p className="text-sm text-stone-600 leading-relaxed">
            Import last year&apos;s roster from a CSV or Excel file, and returning families are matched when they register again instead of starting from scratch. Open registration with the multi-page form, collect payments or payment plans through Stripe, and the check-in list builds itself from who registers.
          </p>
          <p className="text-sm text-stone-600 leading-relaxed">
            Want a walkthrough of each screen first? The <Link href="/demo" className="font-bold text-forest-800 underline">demo camp</Link> is a full sample camp you can click around in without signing up.
          </p>
        </div>
      </section>

      {/* FAQ */}
      <section className="space-y-6 max-w-3xl mx-auto">
        <div className="text-center space-y-2">
          <span className="font-mono text-xs font-bold uppercase text-stone-500 tracking-wider">FAQ</span>
          <h2 className="font-display font-black text-2xl sm:text-4xl text-stone-950">Questions about camp check-in</h2>
        </div>
        <div className="space-y-3">
          <FaqJsonLd faqs={faqs} />
          {faqs.map((faq, idx) => (
            <div key={idx} className="bg-white rounded-2xl border-2 border-stone-200 overflow-hidden shadow-xs">
              <button
                onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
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

      {/* CTA */}
      <section className="bg-forest-950 text-white rounded-3xl p-8 sm:p-14 text-center space-y-6 shadow-2xl border-2 border-emerald-400">
        <h2 className="font-display font-black text-3xl sm:text-5xl text-white">Make this summer&apos;s arrival day the short one.</h2>
        <p className="text-sm sm:text-base text-stone-300 max-w-xl mx-auto leading-relaxed">
          Check-in, health records, cabins and the canteen are included. $3 per registered camper, first 25 free each camp year, no setup fee. See the details on the <Link href="/pricing" className="font-bold text-emerald-300 underline">pricing page</Link>.
        </p>
        <div className="pt-2 flex flex-col sm:flex-row justify-center gap-3">
          <Link href="/start" className="px-10 py-4 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-stone-950 font-black text-sm shadow-xl active:scale-98 transition-transform">
            Create Your Camp Portal →
          </Link>
          <TryDemoButton next="/admin/checkin" source="checkin_lp_footer" className="px-8 py-4 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-sm" />
        </div>
      </section>
    </main>
  );
}
