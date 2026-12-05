import "@fontsource-variable/anek-bangla/index.css";
import "./globals.css";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import Providers from "@/components/Providers";
import { SITE_NAME, SITE_URL } from "@/lib/config";

const DESCRIPTION = "SSC Batch 2K25 কমিউনিটি: শিক্ষার্থীদের তালিকা, স্মৃতির গ্যালারি, ইভেন্ট, নোটিশ ও ব্লগ এক জায়গায়।";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: `${SITE_NAME} | ব্যাচের নিজস্ব ঠিকানা`, template: `%s | ${SITE_NAME}` },
  description: DESCRIPTION,
  applicationName: SITE_NAME,
  openGraph: { type: "website", locale: "bn_BD", siteName: SITE_NAME, title: SITE_NAME, description: DESCRIPTION, url: "/" },
  twitter: { card: "summary_large_image", title: SITE_NAME, description: DESCRIPTION },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f5f7fc" },
    { media: "(prefers-color-scheme: dark)", color: "#080d1d" },
  ],
};

/**
 * Runs before the first paint so there is no flash of the wrong theme, and so the welcome curtain knows whether to play.
 * It must stay tiny and must never throw (storage can be blocked).
 */
const BOOT = `try{var d=document.documentElement,t=localStorage.getItem("theme");if(t==="dark"||(t!=="light"&&matchMedia("(prefers-color-scheme: dark)").matches))d.classList.add("dark")}catch(e){}try{if(location.pathname==="/"&&!sessionStorage.getItem("ssc-intro")&&!matchMedia("(prefers-reduced-motion: reduce)").matches)document.documentElement.dataset.intro="1"}catch(e){}`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="bn" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: BOOT }} />
      </head>
      <body className="antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
