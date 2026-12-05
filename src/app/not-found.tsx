import type { Metadata } from "next";
import NotFoundView from "@/components/NotFoundView";
import SiteChrome from "@/components/layout/SiteChrome";

export const metadata: Metadata = { title: "পাতা পাওয়া যায়নি", robots: { index: false } };

export default function NotFound() {
  return (
    <SiteChrome>
      <NotFoundView />
    </SiteChrome>
  );
}
