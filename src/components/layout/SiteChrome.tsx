import type { ReactNode } from "react";
import Intro from "./Intro";
import SiteFooter from "./SiteFooter";
import SiteHeader from "./SiteHeader";
import TabBar from "./TabBar";

/** The frame of every public page: header, footer and the phone tab bar around the page. */
export default function SiteChrome({ children }: { children: ReactNode }) {
  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-[300] focus:rounded-xl focus:bg-brand focus:px-4 focus:py-2.5 focus:font-bold focus:text-brand-ink"
      >
        মূল অংশে যান
      </a>
      <Intro />
      <SiteHeader />
      <div className="has-tabbar">
        <main id="main" tabIndex={-1} className="outline-none">
          {children}
        </main>
        <SiteFooter />
      </div>
      <TabBar />
    </>
  );
}
