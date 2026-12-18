import type { Metadata } from "next";
import { ShieldCheck } from "lucide-react";

export const metadata: Metadata = {
  title: "Privacy policy",
  description:
    "ShotFrame styles, annotates and exports your screenshots entirely in your browser. No uploads, no accounts, no database and no tracking.",
  alternates: { canonical: "/privacy/" },
};

const sections: { title: string; body: string[] }[] = [
  {
    title: "The short version",
    body: [
      "ShotFrame never receives your screenshots. Everything you add is decoded, drawn and exported by code running inside your own browser tab. We have no servers that process images, no database and no user accounts.",
    ],
  },
  {
    title: "What happens to your screenshots",
    body: [
      "When you paste, drop or choose an image, your browser reads it from your device using the standard Clipboard and File APIs. The pixels are kept in the tab's memory only while the page is open.",
      "Exports are generated locally with the browser's canvas and saved through your browser's normal download mechanism, or written to your clipboard when you choose Copy. Closing or reloading the tab discards the screenshot, its annotations and the undo history.",
      "Your original files are never modified.",
    ],
  },
  {
    title: "Blurred and pixelated regions",
    body: [
      "When you blur or pixelate part of a screenshot, the pixels inside that region are replaced in the exported image. The original pixels are not included in the file. The untouched screenshot stays in the tab's memory, so you can still move or remove the region, until you close the page.",
    ],
  },
  {
    title: "Data we collect",
    body: [
      "ShotFrame does not collect, store or transmit your screenshots, their file names, the text you type into captions, labels or watermarks, or any personal information.",
      "The site is delivered as static files. Like any website, the hosting provider that serves those files may keep standard technical access logs (such as IP address, browser type and time of request) for security and reliability. These logs never contain your images.",
    ],
  },
  {
    title: "Cookies and local storage",
    body: [
      "ShotFrame does not use tracking or advertising cookies. Two things are saved in your browser's local storage so they persist between visits: your light or dark theme preference, and any style presets you choose to save (canvas size, colours, frame and similar settings). Presets never contain image data. You can delete them in the editor or by clearing the site's data in your browser.",
    ],
  },
  {
    title: "Clipboard access",
    body: [
      "Pasting with Ctrl+V or ⌘V only hands ShotFrame what you paste. The Paste from clipboard button and the Copy image button ask your browser for clipboard access when you press them; the clipboard is never read or written in the background.",
    ],
  },
  {
    title: "Third parties",
    body: [
      "No third-party analytics, advertising or tracking scripts are loaded by the application. Captions and labels are drawn with fonts already installed on your device, and the sample screenshots are drawn by the app itself, so nothing is fetched from other sites while you work.",
    ],
  },
  {
    title: "Working offline",
    body: [
      "Once the editor has loaded you can disconnect from the internet and keep working. This is a simple way to verify that no image is sent anywhere.",
    ],
  },
  {
    title: "Changes to this policy",
    body: ["If this policy changes, the updated version will be published on this page with a new revision date."],
  },
];

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6 sm:py-24">
      <p className="text-sm font-medium text-brand">Privacy</p>
      <h1 className="mt-2 text-4xl font-semibold tracking-tight">Privacy policy</h1>
      <p className="mt-3 text-sm text-muted-foreground">Last updated: December 18, 2026</p>
      <div className="mt-8 flex items-start gap-3 rounded-2xl border border-brand/30 bg-brand-soft/60 p-5">
        <ShieldCheck className="mt-0.5 size-5 shrink-0 text-brand" />
        <p className="text-[15px]">
          <strong>Your screenshots stay on your device.</strong> ShotFrame has no backend: it cannot see, store or share
          your images.
        </p>
      </div>
      <div className="mt-10 space-y-10">
        {sections.map((s) => (
          <section key={s.title}>
            <h2 className="text-xl font-semibold tracking-tight">{s.title}</h2>
            <div className="mt-3 space-y-3 leading-relaxed text-muted-foreground">
              {s.body.map((p) => (
                <p key={p}>{p}</p>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
