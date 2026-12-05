import type { NextConfig } from "next";

/**
 * Security headers on every page. There is deliberately no Content-Security-Policy: the tiny theme/intro script in the
 * root layout is inline, and a CSP that allows it would need a per-request nonce, which would make every public page
 * dynamic (no caching). The other headers cost nothing and still block clickjacking and MIME sniffing.
 */
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const config: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  compress: true,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default config;
