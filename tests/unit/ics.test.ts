import { describe, expect, it } from "vitest";
import { buildIcs, fold } from "@/lib/ics";

const now = new Date("2026-12-02T00:00:00Z");

describe("buildIcs", () => {
  it("writes a complete calendar entry", () => {
    const text = buildIcs({ id: "e1", title: "রিইউনিয়ন", venue: "স্কুলের মাঠ", startsAt: "2026-12-05T11:00:00Z" }, now)!;
    expect(text.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(text.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(text).toContain("DTSTART:20261205T110000Z");
    expect(text).toContain("DTEND:20261205T130000Z");
    expect(text).toContain("DTSTAMP:20261202T000000Z");
    expect(text).toContain("UID:e1@ssc-batch-2k25");
  });
  it("escapes the characters the format reserves", () => {
    const text = buildIcs({ id: "e1", title: "ক; খ, গ\\ঘ", description: "প্রথম\nদ্বিতীয়", startsAt: "2026-12-05T11:00:00Z" }, now)!;
    expect(text).toContain("SUMMARY:ক\\; খ\\, গ\\\\ঘ");
    expect(text).toContain("DESCRIPTION:প্রথম\\nদ্বিতীয়");
  });
  it("returns null for a bad date", () => {
    expect(buildIcs({ id: "e1", title: "x", startsAt: "nope" })).toBeNull();
  });
  it("honours a custom length", () => {
    expect(buildIcs({ id: "e1", title: "x", startsAt: "2026-12-05T11:00:00Z", hours: 5 }, now)).toContain("DTEND:20261205T160000Z");
  });
  it("never leaves a line longer than 75 bytes", () => {
    const text = buildIcs({ id: "e1", title: "ক".repeat(120), description: "খ".repeat(200), startsAt: "2026-12-05T11:00:00Z" }, now)!;
    for (const line of text.split("\r\n")) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
  });
});

describe("fold", () => {
  it("leaves short lines alone", () => {
    expect(fold("SUMMARY:short")).toBe("SUMMARY:short");
  });
  it("never cuts a multi-byte letter in half, and unfolding restores the text", () => {
    const line = `SUMMARY:${"ঢাকা কলেজ ".repeat(20)}`;
    const folded = fold(line);
    expect(folded.split("\r\n").length).toBeGreaterThan(1);
    expect(folded.replace(/\r\n /g, "")).toBe(line);
  });
});
