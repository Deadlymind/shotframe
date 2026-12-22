import Link from "next/link";
import { siteConfig } from "@/lib/site";

export function SiteFooter() {
  return (
    <footer className="site-foot">
      <p>
        <strong>Your screenshots stay on your device.</strong>
        <span className="quiet">Free, private, and drawn entirely in your browser.</span>
      </p>
      <nav aria-label="Footer">
        <Link href="/editor/">Editor</Link>
        <Link href="/privacy/">Privacy</Link>
        <Link href="/faq/">FAQ</Link>
        <a href={siteConfig.source}>Source on GitHub</a>
        <a href={siteConfig.loadout} translate="no">
          Loadout
        </a>
      </nav>
    </footer>
  );
}
