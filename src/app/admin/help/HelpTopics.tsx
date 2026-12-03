import Link from "next/link";
import { ArrowRight, PlayCircle } from "lucide-react";
import { Panel } from "@/components/ui";
import { HELP_TOPICS, helpVideoUrl } from "@/lib/help-topics";

/** The topic list and each topic's steps, links and optional video. */
export default function HelpTopics() {
  return (
    <>
      <nav aria-label="Help topics" className="rounded-2xl border border-stone-200 bg-white px-5 py-4">
        <p className="text-xs font-bold uppercase tracking-wide text-stone-500">Topics</p>
        <ol className="mt-2 grid gap-1 text-sm sm:grid-cols-2">
          {HELP_TOPICS.map((topic, index) => (
            <li key={topic.id}>
              <a href={`#${topic.id}`} className="font-semibold text-forest-800 underline-offset-2 hover:underline">
                {index + 1}. {topic.title}
              </a>
            </li>
          ))}
        </ol>
      </nav>

      {HELP_TOPICS.map((topic, index) => {
        const video = helpVideoUrl(topic);
        return (
          <div key={topic.id} id={topic.id} className="scroll-mt-32">
            <Panel title={`${index + 1}. ${topic.title}`} description={topic.summary}>
              <div className="space-y-4">
                <ol className="list-decimal space-y-1.5 pl-5 text-sm leading-relaxed text-stone-800">
                  {topic.steps.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>
                {topic.note && (
                  <p className="rounded-xl border border-sun-100 bg-sun-50 px-4 py-3 text-sm text-stone-800">{topic.note}</p>
                )}
                <div className="flex flex-wrap items-center gap-3">
                  {topic.links.map((link) => (
                    <Link
                      key={link.href}
                      href={link.href}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-forest-800 px-3.5 py-2 text-xs font-bold text-white hover:bg-forest-900"
                    >
                      Go to {link.label}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  ))}
                  {video && (
                    <a
                      href={video}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-forest-800 underline underline-offset-2"
                    >
                      <PlayCircle className="h-4 w-4" />
                      Watch the video
                    </a>
                  )}
                </div>
              </div>
            </Panel>
          </div>
        );
      })}

      <p className="text-sm text-stone-600">
        Still stuck? Press Feedback at the top of the page and say what you were trying to do.
      </p>
    </>
  );
}
