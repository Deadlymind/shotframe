import type { Metadata } from "next";
import { Suspense } from "react";
import { Editor } from "@/components/editor/editor";

export const metadata: Metadata = {
  title: "Screenshot editor",
  description:
    "Paste or drop a screenshot, pick a background and a frame, add arrows, labels and blurred regions, and export a crisp PNG, JPEG or WebP. Everything runs in your browser.",
  alternates: { canonical: "/editor/" },
};

export default function EditorPage() {
  return (
    <Suspense>
      <Editor />
    </Suspense>
  );
}
