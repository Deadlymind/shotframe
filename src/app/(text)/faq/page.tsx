import type { Metadata } from "next";
import Link from "next/link";
import { HungQuestion } from "@/components/site/hung";
import { topics } from "@/lib/faq";

export const metadata: Metadata = {
  title: "FAQ",
  description:
    "Answers about ShotFrame, the free screenshot editor in your browser: privacy, export scales, transparent backdrops, frames, hiding what is private, many screenshots at once, and limits.",
  alternates: { canonical: "/faq/" },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: topics.flatMap(({ entries }) =>
    entries.map(({ q, a }) => ({
      "@type": "Question",
      name: q,
      acceptedAnswer: { "@type": "Answer", text: a },
    })),
  ),
};

export default function FaqPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <div className="notice-head">
        <h1>Frequently asked questions</h1>
        <HungQuestion />
      </div>
      <div className="notice-body faq">
        <div className="faq-side">
          <nav aria-label="Topics">
            {topics.map(({ id, title }) => (
              <a key={id} href={`#${id}`}>
                {title}
              </a>
            ))}
          </nav>
          <p>The quickest answer is often to try it: the editor opens with a made-up screenshot, and nothing you do there can break.</p>
          <Link href="/editor/" className="btn btn-main">
            Open the editor
          </Link>
        </div>
        <div className="faq-topics">
          {topics.map(({ id, title, entries }, i) => (
            <section key={id} id={id} aria-labelledby={`${id}-title`}>
              <h2 id={`${id}-title`}>{title}</h2>
              <div className="faq-list">
                {entries.map(({ q, a }, j) => (
                  <details key={q} name="faq" open={i + j === 0}>
                    <summary>{q}</summary>
                    <p>{a}</p>
                  </details>
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
    </>
  );
}
