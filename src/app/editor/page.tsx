import type { Metadata } from "next";
import { SiteHeader, SkipLink } from "@/components/site/site-header";

export const metadata: Metadata = {
  title: "Screenshot editor",
  description:
    "Paste or drop a screenshot, pick a backdrop and a frame, add arrows, labels, spotlights and hidden areas, and export a crisp PNG, JPEG or WebP. Everything runs in your browser.",
  alternates: { canonical: "/editor/" },
};

export default function EditorPage() {
  return (
    <>
      <SkipLink />
      <div className="notice">
        <SiteHeader />
        <main id="main">
          <h1>Screenshot editor</h1>
        </main>
      </div>
    </>
  );
}
