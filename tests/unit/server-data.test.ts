import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const row = (collection: string, id: string, fields: Record<string, unknown>) => ({ document: { name: `projects/p/databases/(default)/documents/${collection}/${id}`, fields } });
const s = (stringValue: string) => ({ stringValue });
const t = (timestampValue: string) => ({ timestampValue });
const i = (n: number) => ({ integerValue: String(n) });

let fetchMock: ReturnType<typeof vi.fn>;
beforeEach(() => {
  vi.resetModules();
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const load = () => import("@/lib/server-data");

describe("public loaders", () => {
  it("splits events into upcoming (soonest first) and past", async () => {
    const day = 86_400_000;
    const at = (n: number) => new Date(Date.now() + n * day).toISOString();
    fetchMock.mockResolvedValueOnce(
      json([
        row("events", "far", { title: s("দূরের"), startsAt: t(at(30)), capacity: i(0), registeredCount: i(2) }),
        row("events", "near", { title: s("কাছের"), startsAt: t(at(3)), capacity: i(50), registeredCount: i(10) }),
        row("events", "old", { title: s("পুরনো"), startsAt: t(at(-10)), capacity: i(0), registeredCount: i(0) }),
      ]),
    );
    const { getEvents } = await load();
    const { data, failed } = await getEvents();
    expect(failed).toBe(false);
    expect(data.upcoming.map((e) => e.id)).toEqual(["near", "far"]);
    expect(data.past.map((e) => e.id)).toEqual(["old"]);
  });

  it("shows only what the page needs for a photo", async () => {
    fetchMock.mockResolvedValueOnce(
      json([
        row("galleryPhotos", "p1", { url: s("https://i.ibb.co/a.jpg"), thumb: s("https://i.ibb.co/t.jpg"), category: s("বন্ধুরা"), ownerId: s("secret-uid"), status: s("approved") }),
        row("galleryPhotos", "p2", { caption: s("লিংক ছাড়া") }),
      ]),
    );
    const { getPhotos } = await load();
    const { data } = await getPhotos();
    expect(data).toHaveLength(1);
    expect(data[0]).toMatchObject({ id: "p1", category: "বন্ধুরা", status: "approved" });
    expect(JSON.stringify(data)).not.toContain("secret-uid");
  });

  it("drops expired notices and puts pinned ones first", async () => {
    const now = Date.now();
    const iso = (ms: number) => new Date(now + ms).toISOString();
    fetchMock.mockResolvedValueOnce(
      json([
        row("announcements", "new", { title: s("নতুন"), publishedAt: t(iso(-1000)), pinned: { booleanValue: false } }),
        row("announcements", "gone", { title: s("শেষ"), publishedAt: t(iso(-5000)), expiresAt: t(iso(-100)) }),
        row("announcements", "pin", { title: s("পিন"), publishedAt: t(iso(-9000)), pinned: { booleanValue: true } }),
      ]),
    );
    const { getNotices } = await load();
    expect((await getNotices()).data.map((n) => n.id)).toEqual(["pin", "new"]);
  });

  it("does not expose an unpublished post, even if the rules let it through", async () => {
    fetchMock.mockResolvedValueOnce(json({ name: "projects/p/databases/(default)/documents/blogPosts/d1", fields: { title: s("খসড়া"), status: s("draft") } }));
    const { getPost } = await load();
    expect((await getPost("d1")).data).toBeNull();
  });

  it("treats a profile that is not public as not found", async () => {
    fetchMock.mockResolvedValueOnce(json({ error: { status: "PERMISSION_DENIED", message: "x" } }, 403));
    const { getProfile } = await load();
    const r = await getProfile("someone");
    expect(r).toEqual({ data: null, failed: false });
  });

  it("does not show a members-only profile on the public page", async () => {
    fetchMock.mockResolvedValueOnce(json({ name: "projects/p/databases/(default)/documents/publicProfiles/u1", fields: { name: s("রহিম"), visibility: s("members"), verified: { booleanValue: true } } }));
    const { getProfile } = await load();
    expect((await getProfile("u1")).data).toBeNull();
  });
});

describe("when Firestore cannot be reached", () => {
  it("never throws; it says it failed and returns an empty page", async () => {
    fetchMock.mockRejectedValue(new TypeError("fetch failed"));
    const { getPhotos, getEvents, getPosts, getDirectory } = await load();
    expect(await getPhotos()).toEqual({ data: [], failed: true });
    expect(await getEvents()).toEqual({ data: { upcoming: [], past: [] }, failed: true });
    expect(await getPosts()).toEqual({ data: [], failed: true });
    expect(await getDirectory()).toEqual({ data: [], failed: true });
  });

  it("falls back to the built-in home text for settings", async () => {
    fetchMock.mockRejectedValue(new TypeError("fetch failed"));
    const { getSettings } = await load();
    const { DEFAULT_HOME } = await import("@/lib/constants");
    const { data } = await getSettings();
    expect(data.home).toEqual(DEFAULT_HOME);
    expect(data.contact).toEqual({});
    expect(data.stats).toBeNull();
  });

  it("uses the admin's home text when it exists", async () => {
    fetchMock.mockImplementation(async (url: string) =>
      String(url).includes("siteSettings/home")
        ? json({ name: "projects/p/databases/(default)/documents/siteSettings/home", fields: { heroTitle: s("আমাদের শিরোনাম"), heroText: s("আমাদের কথা") } })
        : new Response("{}", { status: 404 }),
    );
    const { getSettings } = await load();
    const { data } = await getSettings();
    expect(data.home).toEqual({ heroTitle: "আমাদের শিরোনাম", heroText: "আমাদের কথা" });
  });
});
