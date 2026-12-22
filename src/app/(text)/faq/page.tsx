import type { Metadata } from "next";
import Link from "next/link";
import { faqs } from "@/lib/faq";

export const metadata: Metadata = {
  title: "FAQ",
  description:
    "Answers about ShotFrame, the free screenshot editor in your browser: privacy, export scales, transparent backdrops, frames, hiding private parts, many screenshots at once, and limits.",
  alternates: { canonical: "/faq/" },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: faqs.map((entry) => ({
    "@type": "Question",
    name: entry.q,
    acceptedAnswer: { "@type": "Answer", text: entry.a },
  })),
};

export default function FaqPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <h1>Frequently asked questions</h1>
      <div className="notice-body faq">
        <div className="faq-side">
          <p>The quickest answer is often to try it: the editor opens with a made-up screenshot, and nothing you do there can break.</p>
          <Link href="/editor/" className="btn btn-main">
            Open the editor
          </Link>
        </div>
        <div className="faq-list">
          {faqs.map((entry, i) => (
            <details key={entry.q} name="faq" open={i === 0}>
              <summary>{entry.q}</summary>
              <p>{entry.a}</p>
            </details>
          ))}
        </div>
      </div>
    </>
  );
}
