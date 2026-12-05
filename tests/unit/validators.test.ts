import { describe, expect, it } from "vitest";
import {
  clean,
  isEmail,
  normalizeFacebook,
  parseLocalInput,
  profileCompleteness,
  toLocalInput,
  validateContact,
  validateContactSettings,
  validateEvent,
  validateHomeSettings,
  validateNotice,
  validatePhoto,
  validatePost,
  validateProfile,
} from "@/lib/validators";

const profile = { name: "রহিম উদ্দিন", roll: "১২", school: "ঢাকা কলেজিয়েট স্কুল", district: "ঢাকা", group: "বিজ্ঞান", passingYear: "২০২৫", visibility: "members" as const };

describe("clean", () => {
  it("trims and collapses spaces", () => {
    expect(clean("  রহিম    উদ্দিন  ")).toBe("রহিম উদ্দিন");
    expect(clean(undefined)).toBe("");
    expect(clean(42)).toBe("");
  });
  it("keeps paragraph breaks only when asked", () => {
    expect(clean("a\n\n\n\nb", true)).toBe("a\n\nb");
    expect(clean("a\nb")).toBe("a b");
  });
});

describe("email and facebook", () => {
  it("checks email shape", () => {
    expect(isEmail("a@b.co")).toBe(true);
    expect(isEmail("a@b")).toBe(false);
    expect(isEmail("a b@c.com")).toBe(false);
    expect(isEmail(`${"a".repeat(250)}@b.com`)).toBe(false);
  });
  it("accepts usernames, short links and full links", () => {
    expect(normalizeFacebook("")).toBe("");
    expect(normalizeFacebook("rahim.uddin")).toBe("https://www.facebook.com/rahim.uddin");
    expect(normalizeFacebook("fb.com/rahim")).toBe("https://fb.com/rahim");
    expect(normalizeFacebook("https://www.facebook.com/rahim")).toBe("https://www.facebook.com/rahim");
  });
  it("lower-cases the scheme and host, because the security rules only accept them that way", () => {
    expect(normalizeFacebook("HTTPS://WWW.Facebook.com/Rahim.Uddin")).toBe("https://www.facebook.com/Rahim.Uddin");
    expect(normalizeFacebook("FB.com/Rahim")).toBe("https://fb.com/Rahim");
  });
  it("rejects other websites and junk", () => {
    expect(normalizeFacebook("https://evil.com/facebook.com/x")).toBeNull();
    expect(normalizeFacebook("javascript:alert(1)")).toBeNull();
    expect(normalizeFacebook("a b")).toBeNull();
    expect(normalizeFacebook("abc")).toBeNull();
  });
});

describe("validateProfile", () => {
  it("accepts a good profile and converts digits", () => {
    const r = validateProfile(profile);
    expect(r.ok).toBe(true);
    expect(r.value.roll).toBe("12");
    expect(r.value.passingYear).toBe(2025);
    expect(r.value.visibility).toBe("members");
    expect(r.value.facebook).toBe("");
  });
  it("defaults an unknown visibility to private", () => {
    expect(validateProfile({ ...profile, visibility: "everyone" as never }).value.visibility).toBe("private");
  });
  it("explains every problem in Bengali", () => {
    const r = validateProfile({ name: "র", roll: "abc", school: "", district: "", group: "অন্য", passingYear: "1999", bio: "ক".repeat(501), facebook: "no way", photoUrl: "https://evil.com/a.jpg" });
    expect(r.ok).toBe(false);
    expect(Object.keys(r.errors).sort()).toEqual(["bio", "district", "facebook", "group", "name", "passingYear", "photoUrl", "roll", "school"]);
    for (const message of Object.values(r.errors)) expect(message).toMatch(/[ঀ-৿]/);
  });
  it("only takes photos from ImgBB", () => {
    expect(validateProfile({ ...profile, photoUrl: "https://i.ibb.co/abc/me.jpg" }).ok).toBe(true);
    expect(validateProfile({ ...profile, photoUrl: "http://i.ibb.co/abc/me.jpg" }).errors.photoUrl).toBeTruthy();
  });
});

describe("profileCompleteness", () => {
  it("counts filled fields", () => {
    expect(profileCompleteness(null).percent).toBe(0);
    const some = profileCompleteness({ name: "ক", school: "খ" });
    expect(some.done).toBe(2);
    expect(some.total).toBe(8);
    expect(profileCompleteness({ name: 1, photoUrl: 1, school: 1, district: 1, group: 1, roll: 1, college: 1, bio: 1 }).percent).toBe(100);
  });
});

describe("validateContact", () => {
  it("lowercases the email and checks lengths", () => {
    const r = validateContact({ name: "রহিম", email: "Rahim@Example.COM", subject: "প্রশ্ন", message: "আমার একটি প্রশ্ন আছে।" });
    expect(r.ok).toBe(true);
    expect(r.value.email).toBe("rahim@example.com");
    const bad = validateContact({ name: "", email: "x", subject: "ক", message: "ছোট" });
    expect(Object.keys(bad.errors).sort()).toEqual(["email", "message", "name", "subject"]);
  });
});

describe("validatePhoto", () => {
  it("needs a known category", () => {
    expect(validatePhoto({ category: "বন্ধুরা" }).ok).toBe(true);
    expect(validatePhoto({ category: "অজানা" }).errors.category).toBeTruthy();
    expect(validatePhoto({ category: "বন্ধুরা", caption: "ক".repeat(201) }).errors.caption).toBeTruthy();
  });
});

describe("validatePost", () => {
  it("builds a plain-text excerpt", () => {
    const r = validatePost({ title: "আমাদের স্মৃতি", body: "## শুরু\n\nএটি একটি **দীর্ঘ** লেখা যা কমপক্ষে বিশ অক্ষরের।" });
    expect(r.ok).toBe(true);
    expect(r.value.excerpt).not.toMatch(/[#*]/);
    expect(r.value.excerpt.length).toBeLessThanOrEqual(180);
  });
  it("rejects short or huge text", () => {
    expect(validatePost({ title: "ab", body: "ছোট" }).ok).toBe(false);
    expect(validatePost({ title: "ঠিক আছে", body: "ক".repeat(20001) }).errors.body).toBeTruthy();
  });
});

describe("events", () => {
  it("reads the picked time as Bangladesh time", () => {
    const r = validateEvent({ title: "রিইউনিয়ন", startsAt: "2026-12-05T17:00", capacity: "০" });
    expect(r.ok).toBe(true);
    expect(r.value.startsAt?.toISOString()).toBe("2026-12-05T11:00:00.000Z");
    expect(r.value.capacity).toBe(0);
  });
  it("round-trips through the datetime-local text", () => {
    const d = parseLocalInput("2026-12-05T17:00")!;
    expect(toLocalInput(d)).toBe("2026-12-05T17:00");
    expect(toLocalInput(null)).toBe("");
  });
  it("rejects bad time text", () => {
    expect(parseLocalInput("")).toBeNull();
    expect(parseLocalInput("05/12/2026")).toBeNull();
    expect(parseLocalInput("2026-13-45T99:99")).toBeNull();
    expect(validateEvent({ title: "রিইউনিয়ন", startsAt: "", capacity: 0 }).errors.startsAt).toBeTruthy();
  });
  it("limits seats", () => {
    expect(validateEvent({ title: "রিইউনিয়ন", startsAt: "2026-12-05T17:00", capacity: -1 }).errors.capacity).toBeTruthy();
    expect(validateEvent({ title: "রিইউনিয়ন", startsAt: "2026-12-05T17:00", capacity: 10001 }).errors.capacity).toBeTruthy();
    expect(validateEvent({ title: "রিইউনিয়ন", startsAt: "2026-12-05T17:00", capacity: 1.5 }).errors.capacity).toBeTruthy();
    expect(validateEvent({ title: "রিইউনিয়ন", startsAt: "2026-12-05T17:00", capacity: "অনেক" }).errors.capacity).toBeTruthy();
  });
});

describe("notices and settings", () => {
  it("validates a notice", () => {
    expect(validateNotice({ title: "জরুরি নোটিশ", pinned: true }).value).toEqual({ title: "জরুরি নোটিশ", body: "", pinned: true });
    expect(validateNotice({ title: "ক" }).errors.title).toBeTruthy();
    expect(validateNotice({ title: "ঠিক আছে", body: "ক".repeat(3001) }).errors.body).toBeTruthy();
  });
  it("validates the home text", () => {
    expect(validateHomeSettings({ heroTitle: "স্বাগতম", heroText: "এটি আমাদের ব্যাচের ঠিকানা।" }).ok).toBe(true);
    expect(validateHomeSettings({ heroTitle: "", heroText: "" }).ok).toBe(false);
    expect(validateHomeSettings({ heroTitle: "ক".repeat(121), heroText: "ঠিক আছে এই লেখা" }).errors.heroTitle).toBeTruthy();
  });
  it("validates contact details, all optional", () => {
    expect(validateContactSettings({}).ok).toBe(true);
    const r = validateContactSettings({ email: "A@B.com", phone: "+880 1700-000000", facebook: "ssc.batch", address: "ঢাকা", hours: "বিকেল" });
    expect(r.ok).toBe(true);
    expect(r.value.email).toBe("a@b.com");
    expect(r.value.facebook).toBe("https://www.facebook.com/ssc.batch");
    const bad = validateContactSettings({ email: "x", phone: "call me", facebook: "bad link here" });
    expect(Object.keys(bad.errors).sort()).toEqual(["email", "facebook", "phone"]);
  });
});
