"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LanguageMenu } from "@/app/language";
import { LoadoutButton } from "@/kit";
import { pages } from "@/lib/site";
import { ThemeButton } from "./theme-button";

export function Brand() {
  return (
    <Link href="/" className="brand" translate="no">
      {/* eslint-disable-next-line @next/next/no-img-element -- a small SVG that is its own best size */}
      <img src="/icon.svg" alt="" width={32} height={32} />
      ShotFrame
    </Link>
  );
}

/** The same row on every page: name, pages, language, theme, all apps. */
export function SiteHeader() {
  const here = usePathname();
  return (
    <header className="site-head">
      <Brand />
      <nav aria-label="Main">
        {pages.map(({ href, title }) => (
          <Link key={href} href={href} aria-current={here === href ? "page" : undefined}>
            {title}
          </Link>
        ))}
      </nav>
      <div className="site-tools">
        <LanguageMenu />
        <ThemeButton />
        <LoadoutButton />
      </div>
    </header>
  );
}

export function SkipLink() {
  return (
    <a className="skip" href="#main">
      Skip to the content
    </a>
  );
}
