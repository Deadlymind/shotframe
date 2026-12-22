import type { ReactNode } from "react";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader, SkipLink } from "@/components/site/site-header";

/** Pages of text hang on the wall like a notice: header and title on the paint, the rest on paper. */
export default function TextLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <SkipLink />
      <div className="notice">
        <SiteHeader />
        <main id="main" className="notice-main">
          {children}
        </main>
      </div>
      <SiteFooter />
    </>
  );
}
