/**
 * Everything the public, server-rendered pages read. Each loader returns `{ data, failed }`: when Firestore cannot be
 * reached or the rules refuse, the page still renders (with an honest notice) instead of crashing.
 */
import { cache } from "react";
import { DEFAULT_HOME } from "./constants";
import { countDocs, FirestoreRestError, getDocument, runQuery, type RestDoc } from "./firestore-rest";
import type { ContactSettings, DirectoryEntry, EventItem, HomeSettings, Notice, Photo, Post, Profile, Stats, Visibility } from "./types";

export type Loaded<T> = { data: T; failed: boolean };

async function safe<T>(label: string, fn: () => Promise<T>, fallback: T): Promise<Loaded<T>> {
  try {
    return { data: await fn(), failed: false };
  } catch (e) {
    console.error(`[firestore] ${label}:`, e instanceof Error ? e.message : e);
    return { data: fallback, failed: true };
  }
}

const str = (v: unknown) => (typeof v === "string" && v.trim() ? v : undefined);
const int = (v: unknown, fallback = 0) => (typeof v === "number" && Number.isFinite(v) ? v : fallback);

/* ---------- mappers ---------- */

const toProfile = ({ id, data: d }: RestDoc): Profile => ({
  id,
  name: str(d.name) ?? "নামহীন",
  roll: str(d.roll),
  school: str(d.school),
  district: str(d.district),
  group: str(d.group),
  passingYear: typeof d.passingYear === "number" ? d.passingYear : undefined,
  bio: str(d.bio),
  photoUrl: str(d.photoUrl),
  college: str(d.college),
  facebook: str(d.facebook),
  visibility: (str(d.visibility) as Visibility) ?? "private",
  verified: d.verified === true,
  createdAt: str(d.createdAt),
  updatedAt: str(d.updatedAt),
});

const toEntry = (doc: RestDoc): DirectoryEntry => {
  const p = toProfile(doc);
  return { id: p.id, name: p.name, roll: p.roll, school: p.school, district: p.district, group: p.group, passingYear: p.passingYear, photoUrl: p.photoUrl, visibility: p.visibility, createdAt: p.createdAt };
};

const toEvent = ({ id, data: d }: RestDoc): EventItem => ({
  id,
  title: str(d.title) ?? "ইভেন্ট",
  description: str(d.description),
  venue: str(d.venue),
  startsAt: str(d.startsAt) ?? "",
  capacity: int(d.capacity),
  registeredCount: int(d.registeredCount),
  createdAt: str(d.createdAt),
});

const toNotice = ({ id, data: d }: RestDoc): Notice => ({
  id,
  title: str(d.title) ?? "নোটিশ",
  body: str(d.body),
  pinned: d.pinned === true,
  publishedAt: str(d.publishedAt),
  expiresAt: str(d.expiresAt) ?? null,
});

const toPhoto = ({ id, data: d }: RestDoc): Photo => ({
  id,
  url: str(d.url) ?? "",
  thumb: str(d.thumb),
  w: typeof d.w === "number" ? d.w : undefined,
  h: typeof d.h === "number" ? d.h : undefined,
  caption: str(d.caption),
  credit: str(d.credit),
  category: str(d.category) ?? "অন্যান্য",
  ownerName: str(d.ownerName),
  status: "approved",
  createdAt: str(d.createdAt),
});

const toPost = ({ id, data: d }: RestDoc): Post => ({
  id,
  title: str(d.title) ?? "শিরোনামহীন",
  body: str(d.body) ?? "",
  excerpt: str(d.excerpt),
  authorId: str(d.authorId),
  authorName: str(d.authorName),
  status: "published",
  createdAt: str(d.createdAt),
  publishedAt: str(d.publishedAt) ?? str(d.createdAt),
});

/* ---------- loaders ---------- */

/** Everyone whose profile is public and verified, newest registrations last. Capped at 1000. */
export const getDirectory = cache(async (): Promise<Loaded<DirectoryEntry[]>> =>
  safe(
    "directory",
    async () => {
      const docs = await runQuery("publicProfiles", {
        where: [["visibility", "==", "public"], ["verified", "==", true]],
        select: ["name", "roll", "school", "district", "group", "passingYear", "photoUrl", "visibility", "createdAt"],
        limit: 1000,
        revalidate: 120,
      });
      return docs.map(toEntry);
    },
    [],
  ));

/** A public profile, or null when it does not exist or is not public (the rules answer 403 for those). */
export const getProfile = cache(async (id: string): Promise<Loaded<Profile | null>> =>
  safe(
    `profile ${id}`,
    async () => {
      try {
        const doc = await getDocument(`publicProfiles/${encodeURIComponent(id)}`, 120);
        const p = doc && toProfile(doc);
        return p && p.visibility === "public" && p.verified ? p : null;
      } catch (e) {
        if (e instanceof FirestoreRestError && (e.code === "permission-denied" || e.status === 403)) return null;
        throw e;
      }
    },
    null,
  ));

/** Pinned first, then newest. Expired notices are dropped. */
export const getNotices = cache(async (limit = 50): Promise<Loaded<Notice[]>> =>
  safe(
    "notices",
    async () => {
      const docs = await runQuery("announcements", { orderBy: [["publishedAt", "desc"]], limit, revalidate: 60 });
      const now = Date.now();
      return docs
        .map(toNotice)
        .filter((n) => !n.expiresAt || +new Date(n.expiresAt) > now)
        .sort((a, b) => Number(b.pinned) - Number(a.pinned));
    },
    [],
  ));

export type SplitEvents = { upcoming: EventItem[]; past: EventItem[] };

export const getEvents = cache(async (): Promise<Loaded<SplitEvents>> =>
  safe(
    "events",
    async () => {
      const all = (await runQuery("events", { orderBy: [["startsAt", "desc"]], limit: 100, revalidate: 60 })).map(toEvent);
      const now = Date.now();
      return {
        upcoming: all.filter((e) => +new Date(e.startsAt) >= now).reverse(),
        past: all.filter((e) => +new Date(e.startsAt) < now),
      };
    },
    { upcoming: [], past: [] },
  ));

export const getEvent = cache(async (id: string): Promise<Loaded<EventItem | null>> =>
  safe(
    `event ${id}`,
    async () => {
      try {
        const doc = await getDocument(`events/${encodeURIComponent(id)}`, 60);
        return doc ? toEvent(doc) : null;
      } catch (e) {
        if (e instanceof FirestoreRestError && (e.code === "permission-denied" || e.status === 403)) return null;
        throw e;
      }
    },
    null,
  ));

export const getPhotos = cache(async (category?: string, limit = 48): Promise<Loaded<Photo[]>> =>
  safe(
    "photos",
    async () => {
      const where: [string, "==", unknown][] = [["status", "==", "approved"]];
      if (category) where.push(["category", "==", category]);
      const docs = await runQuery("galleryPhotos", { where, orderBy: [["createdAt", "desc"]], limit, revalidate: 60 });
      return docs.map(toPhoto).filter((p) => p.url);
    },
    [],
  ));

export const getPosts = cache(async (limit = 30): Promise<Loaded<Post[]>> =>
  safe(
    "posts",
    async () => {
      const docs = await runQuery("blogPosts", { where: [["status", "==", "published"]], orderBy: [["publishedAt", "desc"]], limit, revalidate: 60 });
      return docs.map(toPost);
    },
    [],
  ));

export const getPost = cache(async (id: string): Promise<Loaded<Post | null>> =>
  safe(
    `post ${id}`,
    async () => {
      try {
        const doc = await getDocument(`blogPosts/${encodeURIComponent(id)}`, 120);
        const p = doc && toPost(doc);
        return doc && doc.data.status === "published" ? p : null;
      } catch (e) {
        if (e instanceof FirestoreRestError && (e.code === "permission-denied" || e.status === 403)) return null;
        throw e;
      }
    },
    null,
  ));

export type SiteSettings = { home: HomeSettings; contact: ContactSettings; stats: Stats | null };

export const getSettings = cache(async (): Promise<Loaded<SiteSettings>> =>
  safe<SiteSettings>(
    "settings",
    async () => {
      const [home, contact, stats] = await Promise.all(
        ["home", "contact", "stats"].map((id) => getDocument(`siteSettings/${id}`, 300).catch(() => null)),
      );
      return {
        home: { heroTitle: str(home?.data.heroTitle) ?? DEFAULT_HOME.heroTitle, heroText: str(home?.data.heroText) ?? DEFAULT_HOME.heroText },
        contact: {
          email: str(contact?.data.email),
          phone: str(contact?.data.phone),
          address: str(contact?.data.address),
          facebook: str(contact?.data.facebook),
          hours: str(contact?.data.hours),
        },
        stats: typeof stats?.data.members === "number" ? { members: stats.data.members } : null,
      };
    },
    { home: DEFAULT_HOME, contact: {}, stats: null },
  ));

/** Numbers for the home page. Counts are rounded to 5-minute windows so the request body (and its cache key) stays stable. */
export const getPublicCounts = cache(async (): Promise<Loaded<{ photos: number; upcomingEvents: number }>> =>
  safe(
    "counts",
    async () => {
      const bucket = new Date(Math.floor(Date.now() / 300_000) * 300_000);
      const [photos, upcomingEvents] = await Promise.all([
        countDocs("galleryPhotos", [["status", "==", "approved"]], 300),
        countDocs("events", [["startsAt", ">=", bucket]], 300),
      ]);
      return { photos, upcomingEvents };
    },
    { photos: 0, upcomingEvents: 0 },
  ));

/** Ids for the sitemap. */
export async function getSitemapIds(): Promise<{ profiles: string[]; posts: string[]; events: string[] }> {
  const ids = (collection: string, where: [string, "==", unknown][]) =>
    runQuery(collection, { where, select: [], limit: 1000, revalidate: 3600 }).then((d) => d.map((x) => x.id)).catch(() => [] as string[]);
  const [profiles, posts, events] = await Promise.all([
    ids("publicProfiles", [["visibility", "==", "public"], ["verified", "==", true]]),
    ids("blogPosts", [["status", "==", "published"]]),
    runQuery("events", { select: [], limit: 200, revalidate: 3600 }).then((d) => d.map((x) => x.id)).catch(() => [] as string[]),
  ]);
  return { profiles, posts, events };
}
