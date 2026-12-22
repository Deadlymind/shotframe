import Link from "next/link";
import { HungNothing } from "@/components/site/hung";
import { SiteHeader, SkipLink } from "@/components/site/site-header";

export const metadata = {
  title: { absolute: "Page not found · ShotFrame" },
  robots: { index: false },
};

/** An empty frame, a little crooked, on an otherwise tidy wall. */
export default function NotFound() {
  return (
    <>
      <SkipLink />
      <div className="lost on-wall">
        <SiteHeader />
        <main id="main">
          <HungNothing />
          <div className="lost-words">
            <h1>Nothing hangs here</h1>
            <p>This page could not be found. The link may be broken, or the page may have moved.</p>
            <div className="lost-buttons">
              <Link className="btn btn-main" href="/editor/">
                Open the editor
              </Link>
              <Link className="btn" href="/">
                Home
              </Link>
            </div>
          </div>
        </main>
        <div className="skirting" aria-hidden="true" />
      </div>
    </>
  );
}
