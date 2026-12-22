import type { Metadata } from "next";
import Link from "next/link";
import { PlayCircle } from "lucide-react";
import TryDemoButton from "@/components/TryDemoButton";
import { HELP_TOPICS, helpVideoUrl } from "@/lib/help-topics";

const title = "CamperRoster Help Center: How Every Screen Works";
const description =
  "Step-by-step guides and short videos for running summer camp registration, cabins, documents, medications, the canteen and your team in CamperRoster.";
const url = "https://camperroster.com/help";

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: url },
  openGraph: { title, description, url, type: "website", siteName: "CamperRoster", images: ["/images/camp_hero.jpg"] },
};

/**
 * Public help center. The same how-tos staff read at /admin/help, open to
 * anyone, so a director can learn the product and try each screen in the demo
 * camp without talking to anybody.
 */
export default function HelpCenter() {
  return (
    <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-24 space-y-12">
      <section className="text-center max-w-3xl mx-auto space-y-4">
        <span className="eyebrow-pill bg-forest-100 text-forest-950 border border-forest-300">HELP CENTER</span>
        <h1 className="font-display font-black text-3xl sm:text-5xl text-stone-950 tracking-tight leading-[1.1]">
          How to run your camp in CamperRoster
        </h1>
        <p className="text-base sm:text-lg text-stone-600 font-medium leading-relaxed">
          Short steps for every screen. Read a guide, then open the same screen in our demo camp and click around. Nothing you do there is saved.
        </p>
        <div className="flex flex-col sm:flex-row justify-center gap-3 pt-2">
          <TryDemoButton source="help_index" />
          <Link href="/start" className="px-8 py-4 rounded-xl bg-forest-900 hover:bg-forest-950 text-white font-black text-sm shadow-md">
            Create your camp ($0 setup)
          </Link>
        </div>
      </section>

      <ol className="grid gap-4 sm:grid-cols-2">
        {HELP_TOPICS.map((topic, index) => (
          <li key={topic.id}>
            <Link
              href={`/help/${topic.id}`}
              className="block h-full rounded-2xl border-2 border-stone-200 bg-white p-5 hover:border-forest-800 transition-colors"
            >
              <span className="font-mono text-xs font-bold text-forest-800">{index + 1}</span>
              <h2 className="font-display font-black text-lg text-stone-950 mt-1">{topic.title}</h2>
              <p className="text-sm text-stone-600 mt-1 leading-relaxed">{topic.summary}</p>
              {helpVideoUrl(topic) && (
                <span className="inline-flex items-center gap-1 mt-3 text-xs font-bold text-forest-800">
                  <PlayCircle className="w-4 h-4" /> Has a video
                </span>
              )}
            </Link>
          </li>
        ))}
      </ol>

      <p className="text-center text-sm text-stone-600">
        Can&apos;t find it? Email <a href="mailto:director@camperroster.com" className="font-bold text-forest-900 underline">director@camperroster.com</a> and we answer in writing, usually the same day.
      </p>
    </main>
  );
}
