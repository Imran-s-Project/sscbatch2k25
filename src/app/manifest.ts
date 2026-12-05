import type { MetadataRoute } from "next";
import { SITE_NAME, TAGLINE } from "@/lib/config";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: SITE_NAME,
    short_name: "SSC 2K25",
    description: TAGLINE,
    start_url: "/",
    display: "standalone",
    lang: "bn",
    background_color: "#f5f7fc",
    theme_color: "#1f3fd1",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
