export const siteConfig = {
  name: "ShotFrame",
  tagline: "Free screenshot beautifier and annotator",
  description:
    "Put a plain screenshot in a frame, on a backdrop mixed from its own colours. Add arrows, numbered steps, spotlights and magnifiers, hide what is private, and export PNG, JPEG or WebP in every social size. It all happens in your browser: your screenshots never leave your device.",
  /** Set NEXT_PUBLIC_SITE_URL at build time to your production URL. */
  url: (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, ""),
  source: "https://github.com/Deadlymind/shotframe",
  loadout: "https://deadlymind.com/loadout",
  keywords: [
    "screenshot beautifier",
    "screenshot mockup generator",
    "add background to screenshot",
    "browser frame screenshot",
    "device frame mockup",
    "annotate screenshot online",
    "blur part of screenshot",
    "pixelate screenshot",
    "batch screenshots",
    "screenshot to social media image",
    "free screenshot editor",
  ],
};

/** The pages of the header, in this order. The command palette offers them too. */
export const pages = [
  { href: "/editor/", title: "Editor" },
  { href: "/faq/", title: "FAQ" },
  { href: "/privacy/", title: "Privacy" },
];
