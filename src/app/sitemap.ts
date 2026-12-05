import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/config";
import { getSitemapIds } from "@/lib/server-data";

export const revalidate = 3600;

const FIXED = ["", "/students", "/gallery", "/events", "/notices", "/blog", "/contact", "/register", "/login"];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { profiles, posts, events } = await getSitemapIds();
  const url = (path: string) => `${SITE_URL}${path}`;
  return [
    ...FIXED.map((p) => ({ url: url(p || "/"), changeFrequency: "daily" as const, priority: p === "" ? 1 : 0.7 })),
    ...profiles.map((id) => ({ url: url(`/students/${id}`), changeFrequency: "monthly" as const, priority: 0.4 })),
    ...posts.map((id) => ({ url: url(`/blog/${id}`), changeFrequency: "monthly" as const, priority: 0.6 })),
    ...events.map((id) => ({ url: url(`/events/${id}`), changeFrequency: "weekly" as const, priority: 0.6 })),
  ];
}
