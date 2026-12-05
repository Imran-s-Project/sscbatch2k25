import { describe, expect, it } from "vitest";
import { clock, dayParts, dhaka, fromBn, hash, initial, num, rollValue, sl, summary, timeAgo, toBn, toDate } from "@/lib/format";

describe("digits", () => {
  it("converts to and from Bengali digits", () => {
    expect(toBn(2025)).toBe("২০২৫");
    expect(fromBn("২০২৫")).toBe("2025");
    expect(fromBn(toBn("0123456789"))).toBe("0123456789");
  });
  it("leaves other characters alone", () => {
    expect(toBn("রোল 12-ক")).toBe("রোল ১২-ক");
    expect(fromBn("রোল ১২")).toBe("রোল 12");
  });
  it("pads serial numbers", () => {
    expect(sl(3)).toBe("০৩");
    expect(sl(12)).toBe("১২");
    expect(sl(7, 3)).toBe("০০৭");
  });
  it("groups large numbers the South Asian way", () => {
    expect(num(1234567)).toBe("১২,৩৪,৫৬৭");
    expect(num(0)).toBe("০");
  });
});

describe("dates", () => {
  it("returns null for missing or invalid input", () => {
    expect(toDate(undefined)).toBeNull();
    expect(toDate("")).toBeNull();
    expect(toDate("not a date")).toBeNull();
    expect(toDate("2026-12-02T00:00:00Z")).toBeInstanceOf(Date);
  });
  it("formats in Bangladesh time, not the server's", () => {
    // 20:30 UTC on 2 December is already 3 December in Dhaka (UTC+6).
    const text = dhaka("2026-12-02T20:30:00Z");
    expect(text).toContain("৩");
    expect(text).toContain("ডিসেম্বর");
    expect(text).toContain("২০২৬");
    expect(dhaka("garbage")).toBe("");
  });
  it("splits a date into parts", () => {
    const p = dayParts("2026-12-02T20:30:00Z");
    expect(p.day).toBe("৩");
    expect(p.month).toBe("ডিসেম্বর");
    expect(p.year).toBe("২০২৬");
    expect(p.weekday).toBeTruthy();
    expect(p.time).toBe("রাত ২:৩০");
  });
  it("says the time of day the Bengali way, in Bangladesh time", () => {
    // Dhaka is UTC+6, so 00:00Z is 6 in the morning there.
    expect(clock("2026-12-02T00:00:00Z")).toBe("সকাল ৬টা");
    expect(clock("2026-12-02T04:30:00Z")).toBe("সকাল ১০:৩০");
    expect(clock("2026-12-02T06:00:00Z")).toBe("দুপুর ১২টা");
    expect(clock("2026-12-02T09:05:00Z")).toBe("বিকাল ৩:০৫");
    expect(clock("2026-12-02T12:30:00Z")).toBe("সন্ধ্যা ৬:৩০");
    expect(clock("2026-12-02T15:00:00Z")).toBe("রাত ৯টা");
    expect(clock("2026-12-02T18:00:00Z")).toBe("রাত ১২টা"); // midnight
    expect(clock("2026-12-02T21:45:00Z")).toBe("রাত ৩:৪৫");
    expect(clock("2026-12-02T22:00:00Z")).toBe("ভোর ৪টা");
    expect(clock(null)).toBe("");
  });
  it("never prints Latin AM or PM", () => {
    for (const h of [0, 5, 11, 12, 17, 23]) {
      const iso = `2026-12-02T${String(h).padStart(2, "0")}:07:00Z`;
      expect(clock(iso)).not.toMatch(/[A-Za-z]/);
      expect(dhaka(iso, true)).not.toMatch(/[A-Za-z]/);
    }
  });
  it("puts the time after the date when asked", () => {
    expect(dhaka("2026-12-02T12:30:00Z", true)).toMatch(/ডিসেম্বর.*২০২৬, সন্ধ্যা ৬:৩০$/);
    expect(dhaka("2026-12-02T12:30:00Z")).not.toContain("সন্ধ্যা");
  });
  it("says how long ago something happened", () => {
    const now = Date.parse("2026-12-02T12:00:00Z");
    expect(timeAgo("2026-12-02T11:59:50Z", now)).toBe("এইমাত্র");
    expect(timeAgo("2026-12-02T11:30:00Z", now)).toBe("৩০ মিনিট আগে");
    expect(timeAgo("2026-12-02T09:00:00Z", now)).toBe("৩ ঘণ্টা আগে");
    expect(timeAgo("2026-12-01T09:00:00Z", now)).toBe("গতকাল");
    expect(timeAgo("2026-11-27T12:00:00Z", now)).toBe("৫ দিন আগে");
    expect(timeAgo("2026-01-01T12:00:00Z", now)).toContain("২০২৬");
    expect(timeAgo(undefined, now)).toBe("");
  });
});

describe("text helpers", () => {
  it("takes the first visible letter", () => {
    expect(initial("রহিম")).toBe("র");
    expect(initial("  ")).toBe("?");
    expect(initial(undefined)).toBe("?");
  });
  it("summarises text without markdown marks", () => {
    expect(summary("## শিরোনাম\n\n**মোটা** লেখা", 100)).toBe("শিরোনাম মোটা লেখা");
    const long = "ক".repeat(300);
    const s = summary(long, 50);
    expect([...s].length).toBe(50);
    expect(s.endsWith("…")).toBe(true);
    expect(summary(undefined)).toBe("");
  });
  it("hashes the same text to the same number", () => {
    expect(hash("রহিম")).toBe(hash("রহিম"));
    expect(hash("a")).not.toBe(hash("b"));
  });
  it("turns a roll into a sortable number", () => {
    expect(rollValue("১২")).toBe(12);
    expect(rollValue("07")).toBe(7);
    expect(rollValue("ক")).toBe(Number.POSITIVE_INFINITY);
    expect(rollValue(undefined)).toBe(Number.POSITIVE_INFINITY);
    expect(["১০", "২", "ক", "১"].sort((a, b) => rollValue(a) - rollValue(b))).toEqual(["১", "২", "১০", "ক"]);
  });
});
