export const siteConfig = {
  name: "ShotFrame",
  tagline: "Free screenshot beautifier and annotator",
  description:
    "Turn plain screenshots into polished images in your browser for free. Add gradient and mesh backgrounds, browser and device frames, shadows, 3D tilt, arrows, labels and blurred regions, then export PNG, JPEG or WebP at up to 3x. Your screenshots never leave your device.",
  /** Set NEXT_PUBLIC_SITE_URL at build time to your production URL. */
  url: (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, ""),
  keywords: [
    "screenshot beautifier",
    "screenshot mockup generator",
    "add background to screenshot",
    "browser frame screenshot",
    "device frame mockup",
    "annotate screenshot online",
    "blur part of screenshot",
    "pixelate screenshot",
    "screenshot to social media image",
    "free screenshot editor",
  ],
};

export const navLinks = [
  { href: "/#features", label: "Features" },
  { href: "/faq/", label: "FAQ" },
  { href: "/privacy/", label: "Privacy" },
];
