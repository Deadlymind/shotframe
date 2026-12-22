import type { Metadata } from "next";
import { Editor } from "@/components/editor/editor";
import { SkipLink } from "@/components/site/site-header";
import { KEPT } from "@/lib/draft";
import "@/styles/editor.css";

export const metadata: Metadata = {
  title: "Screenshot editor",
  description:
    "Paste or drop a screenshot, pick a backdrop and a frame, add arrows, labels, spotlights and hidden areas, and export a crisp PNG, JPEG or WebP. Everything runs in your browser.",
  alternates: { canonical: "/editor/" },
};

/** Somebody who comes back finds the draft on the wall. The sample in the page would only flash up before it. */
const lookForDraft = `try{if(localStorage.getItem("${KEPT}"))document.documentElement.dataset.kept=""}catch{}`;

export default function EditorPage() {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: lookForDraft }} />
      <SkipLink />
      <Editor />
    </>
  );
}
