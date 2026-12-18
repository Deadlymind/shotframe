import Link from "next/link";
import {
  AppWindow,
  ArrowRight,
  Box,
  ClipboardPaste,
  Download,
  EyeOff,
  Frame,
  Layers,
  Lock,
  MoveUpRight,
  Palette,
  Ratio,
  ScanLine,
  ShieldCheck,
  Sparkles,
  SunDim,
  Type,
  Undo2,
  WandSparkles,
} from "lucide-react";
import { HeroArt } from "@/components/landing/hero-art";
import { Button } from "@/components/ui/button";
import { faqs } from "@/lib/faq";
import { siteConfig } from "@/lib/site";

const features = [
  { icon: Palette, title: "Backgrounds that flatter", text: "Solid colours, 24 gradients, 12 mesh gradients, six subtle patterns, your own image with blur, or fully transparent." },
  { icon: AppWindow, title: "Frames drawn for you", text: "A browser window with an editable address bar, a desktop window, and phone, tablet and laptop outlines, light or dark." },
  { icon: Box, title: "3D tilt and perspective", text: "Rotate, tilt on two axes and set the camera distance. The shadow follows the tilted shape." },
  { icon: SunDim, title: "Shadows and borders", text: "Seven shadow presets or a custom one with colour, blur and offset, plus an optional border." },
  { icon: Ratio, title: "Sized for where it goes", text: "16:9, 4:3, 1:1, 4:5 and 9:16, common post, story, banner and link-preview sizes, a custom size, or fit to the image." },
  { icon: MoveUpRight, title: "Annotations that point", text: "Arrows, rectangles, ellipses, text labels, numbered steps and a highlighter. Select, move, resize, recolour and reorder." },
  { icon: EyeOff, title: "Blur and pixelate for real", text: "Hidden regions replace the pixels in the exported file. They are not an overlay that can be peeled off." },
  { icon: Type, title: "Caption and watermark", text: "Add a title and subtitle above or below, and an optional small watermark in any corner." },
  { icon: Download, title: "Crisp exports", text: "PNG, JPEG or WebP at 1x, 2x or 3x, or copy straight to the clipboard. The export matches the preview pixel for pixel." },
  { icon: Layers, title: "Presets you can keep", text: "Eight built-in looks, and your own styles saved in this browser so every screenshot matches." },
  { icon: Undo2, title: "Undo everything", text: "Every design change and annotation can be undone and redone, with the usual keyboard shortcuts." },
  { icon: ClipboardPaste, title: "Paste and go", text: "Press Ctrl+V with a screenshot on the clipboard. Swap it later and keep all your styling." },
];

const steps = [
  { icon: ClipboardPaste, title: "Paste a screenshot", text: "Ctrl+V, drag and drop, or pick a file. Or start with one of the made-up samples." },
  { icon: WandSparkles, title: "Style and annotate", text: "Choose a preset or tune the background, frame, shadow and tilt. Point things out and hide what is private." },
  { icon: Download, title: "Export or copy", text: "Download a 2x PNG, a small WebP or a JPEG, or copy the image and paste it where you need it." },
];

const backdrops = [
  "linear-gradient(135deg,#f0abfc,#a78bfa,#60a5fa)",
  "linear-gradient(135deg,#fde68a,#fb923c,#f43f5e)",
  "linear-gradient(150deg,#67e8f9,#3b82f6,#4338ca)",
  "linear-gradient(135deg,#d9f99d,#4ade80,#0d9488)",
  "radial-gradient(circle at 15% 20%,#22d3ee,transparent 60%),radial-gradient(circle at 85% 15%,#a855f7,transparent 60%),radial-gradient(circle at 70% 95%,#ec4899,transparent 60%),#1e1b4b",
  "radial-gradient(circle at 10% 10%,#fda4af,transparent 60%),radial-gradient(circle at 90% 20%,#fcd34d,transparent 60%),radial-gradient(circle at 80% 95%,#f0abfc,transparent 60%),#fff7ed",
  "linear-gradient(160deg,#1e1b4b,#7e22ce,#f472b6)",
  "linear-gradient(135deg,#0f172a,#334155,#64748b)",
];

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: siteConfig.name,
  applicationCategory: "DesignApplication",
  operatingSystem: "Any (web browser)",
  description: siteConfig.description,
  url: siteConfig.url,
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  featureList: features.map((f) => f.title),
};

const brandButton = "h-11 bg-brand px-5 text-base text-brand-foreground hover:bg-brand/90";

export default function HomePage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="bg-dotgrid pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_at_top,black_20%,transparent_70%)]" />
        <div className="relative mx-auto grid max-w-6xl gap-12 px-4 pt-16 pb-20 sm:px-6 lg:grid-cols-[1fr_1.1fr] lg:items-center lg:pt-24">
          <div className="space-y-7">
            <div className="inline-flex items-center gap-2 rounded-full border bg-background/80 px-3 py-1 text-xs font-medium text-muted-foreground shadow-xs">
              <ShieldCheck className="size-3.5 text-brand" /> Free · No sign-up · Nothing is uploaded
            </div>
            <h1 className="text-4xl leading-[1.05] font-semibold tracking-tight text-balance sm:text-5xl xl:text-[3.4rem]">
              Plain screenshot in. <span className="text-brand">Polished image out.</span>
            </h1>
            <p className="max-w-xl text-lg text-pretty text-muted-foreground">
              ShotFrame puts your screenshot on a clean background, wraps it in a frame, adds a shadow or a 3D tilt, and lets
              you point at what matters and hide what does not. All of it happens in your browser.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <Button asChild size="lg" className={brandButton}>
                <Link href="/editor/">
                  Open the editor <ArrowRight />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="h-11 px-5 text-base">
                <Link href="/editor/?sample=dashboard">
                  <Sparkles /> Try with a sample
                </Link>
              </Button>
            </div>
            <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
              <li className="flex items-center gap-1.5">
                <Lock className="size-4" /> No uploads
              </li>
              <li className="flex items-center gap-1.5">
                <ScanLine className="size-4" /> Up to 3x export
              </li>
              <li className="flex items-center gap-1.5">
                <Frame className="size-4" /> No forced watermark
              </li>
            </ul>
          </div>
          <HeroArt />
        </div>
      </section>

      {/* Backdrops strip */}
      <section className="border-y bg-muted/30">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-14 sm:px-6 lg:grid-cols-[1fr_1.4fr] lg:items-center">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">The same screenshot, a different mood</h2>
            <p className="mt-3 text-muted-foreground">
              Switch backgrounds with one click and watch the preview update. Fine-tune the angle and colours of any
              gradient, or go transparent and drop the result onto your own artwork.
            </p>
          </div>
          <ul className="grid grid-cols-4 gap-3" aria-label="Example backgrounds">
            {backdrops.map((b, i) => (
              <li key={i} className="flex aspect-[4/3] items-center justify-center rounded-xl border border-black/5 shadow-sm dark:border-white/10" style={{ background: b }}>
                <span className="block h-[52%] w-[62%] rounded-md bg-white/95 shadow-lg shadow-black/25">
                  <span className="block h-[22%] rounded-t-md bg-zinc-200" />
                </span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-20 sm:px-6">
        <div className="max-w-2xl">
          <p className="text-sm font-medium text-brand">Features</p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Everything between the capture and the post</h2>
          <p className="mt-4 text-lg text-muted-foreground">
            Made for changelogs, docs, launch posts, bug reports and slide decks: the places where a raw screenshot looks
            unfinished.
          </p>
        </div>
        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((f) => (
            <div key={f.title} className="rounded-2xl border bg-card p-5 transition-colors hover:border-brand/40">
              <div className="flex size-9 items-center justify-center rounded-lg bg-brand-soft text-brand">
                <f.icon className="size-5" />
              </div>
              <h3 className="mt-4 font-semibold">{f.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{f.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Steps */}
      <section className="border-y bg-muted/30">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">Done in three steps</h2>
          <ol className="mt-10 grid gap-6 md:grid-cols-3">
            {steps.map((s, i) => (
              <li key={s.title} className="relative rounded-2xl border bg-background p-6">
                <span className="absolute -top-3 left-5 flex size-7 items-center justify-center rounded-full bg-brand font-heading text-sm font-semibold text-brand-foreground">
                  {i + 1}
                </span>
                <s.icon className="size-6 text-brand" />
                <h3 className="mt-4 text-lg font-semibold">{s.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Privacy */}
      <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
        <div className="grid gap-8 rounded-3xl border bg-card p-8 sm:p-12 lg:grid-cols-[1.2fr_1fr] lg:items-center">
          <div>
            <div className="flex size-11 items-center justify-center rounded-xl bg-brand text-brand-foreground">
              <ShieldCheck className="size-6" />
            </div>
            <h2 className="mt-5 text-3xl font-semibold tracking-tight">Screenshots show a lot. Keep them to yourself.</h2>
            <p className="mt-4 text-muted-foreground">
              Inboxes, dashboards, customer names, half-finished work: screenshots are full of things that should not sit on
              someone else&apos;s server. ShotFrame has no server. The image is read, styled and exported by your browser,
              and it is gone when you close the tab.
            </p>
          </div>
          <ul className="space-y-3 text-sm">
            {[
              "No upload, no account, no analytics",
              "Blur and pixelate change the exported pixels",
              "Works offline once the page has loaded",
              "Only presets and the theme are saved, on your device",
            ].map((line) => (
              <li key={line} className="flex items-start gap-2.5 rounded-xl border bg-background px-4 py-3">
                <ShieldCheck className="mt-0.5 size-4 shrink-0 text-brand" /> {line}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* FAQ teaser */}
      <section className="border-t bg-muted/30">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">Questions, answered</h2>
            <Button asChild variant="outline">
              <Link href="/faq/">
                All questions <ArrowRight />
              </Link>
            </Button>
          </div>
          <dl className="mt-10 grid gap-4 md:grid-cols-2">
            {faqs.slice(0, 4).map((f) => (
              <div key={f.q} className="rounded-2xl border bg-background p-6">
                <dt className="font-semibold">{f.q}</dt>
                <dd className="mt-2 text-sm leading-relaxed text-muted-foreground">{f.a}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-6xl px-4 py-20 text-center sm:px-6">
        <h2 className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">Your next screenshot deserves a frame</h2>
        <p className="mx-auto mt-4 max-w-xl text-lg text-muted-foreground">It takes about ten seconds, and nothing leaves your device.</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Button asChild size="lg" className={brandButton}>
            <Link href="/editor/">
              Open the editor <ArrowRight />
            </Link>
          </Button>
          <Button asChild size="lg" variant="outline" className="h-11 px-5 text-base">
            <Link href="/editor/?sample=mobile">Try the phone sample</Link>
          </Button>
        </div>
      </section>
    </>
  );
}
