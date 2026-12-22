import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import TryDemoButton from "@/components/TryDemoButton";
import { HELP_TOPICS, helpTopic, helpVideoUrl, isInlineVideo } from "@/lib/help-topics";

type Params = { topic: string };

export function generateStaticParams(): Params[] {
  return HELP_TOPICS.map((t) => ({ topic: t.id }));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const topic = helpTopic((await params).topic);
  if (!topic) return {};
  const url = `https://camperroster.com/help/${topic.id}`;
  return {
    title: { absolute: `${topic.title} | CamperRoster Help` },
    description: topic.summary,
    alternates: { canonical: url },
    openGraph: { title: topic.title, description: topic.summary, url, type: "article", siteName: "CamperRoster", images: ["/images/camp_hero.jpg"] },
  };
}

export default async function HelpTopicPage({ params }: { params: Promise<Params> }) {
  const topic = helpTopic((await params).topic);
  if (!topic) notFound();

  const video = helpVideoUrl(topic);
  const index = HELP_TOPICS.findIndex((t) => t.id === topic.id);
  const nextTopic = HELP_TOPICS[index + 1];

  const howTo = {
    "@context": "https://schema.org",
    "@type": "HowTo",
    name: topic.title,
    description: topic.summary,
    step: topic.steps.map((text, i) => ({ "@type": "HowToStep", position: i + 1, text })),
  };

  const breadcrumbs = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: "https://camperroster.com/" },
      { "@type": "ListItem", position: 2, name: "Help", item: "https://camperroster.com/help" },
      { "@type": "ListItem", position: 3, name: topic.title, item: `https://camperroster.com/help/${topic.id}` },
    ],
  };

  return (
    <main className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-24 space-y-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify([howTo, breadcrumbs]).replace(/</g, "\\u003c") }} />
      <nav className="text-sm font-bold">
        <Link href="/help" className="text-forest-900 underline underline-offset-4">← Help center</Link>
      </nav>

      <header className="space-y-3">
        <h1 className="font-display font-black text-3xl sm:text-4xl text-stone-950 tracking-tight">{topic.title}</h1>
        <p className="text-base sm:text-lg text-stone-600 leading-relaxed">{topic.summary}</p>
      </header>

      {video && isInlineVideo(video) && (
        <video
          src={video}
          poster={topic.videoPoster}
          controls
          playsInline
          preload="none"
          className="w-full rounded-2xl border-2 border-stone-200 shadow-lg bg-stone-100"
        />
      )}
      {video && !isInlineVideo(video) && (
        <a href={video} target="_blank" rel="noreferrer" className="inline-block font-bold text-forest-900 underline">Watch the video</a>
      )}

      <ol className="list-decimal space-y-3 pl-6 text-base leading-relaxed text-stone-800">
        {topic.steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>

      {topic.note && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-stone-800">{topic.note}</p>
      )}

      {topic.demoPath && (
        <section className="rounded-2xl bg-forest-950 text-white p-6 sm:p-8 space-y-3">
          <h2 className="font-display font-black text-xl sm:text-2xl">Try it yourself</h2>
          <p className="text-sm text-stone-300">
            Open this screen in Camp Willow Creek, our sample camp with made-up campers. Click anything. Nothing is saved, and no account is needed.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 pt-1">
            <TryDemoButton
              next={topic.demoPath}
              source={`help_${topic.id}`}
              label="Open this screen in the demo camp"
              className="px-6 py-3 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-stone-950 font-black text-sm"
            />
            <Link href="/start" className="px-6 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-sm text-center">
              Create your camp
            </Link>
          </div>
        </section>
      )}

      {nextTopic && (
        <p className="text-sm">
          Next: <Link href={`/help/${nextTopic.id}`} className="font-bold text-forest-900 underline underline-offset-4">{nextTopic.title}</Link>
        </p>
      )}
    </main>
  );
}
