import { describe, expect, it } from "vitest";
import { readingLabel, readingMinutes } from "@/lib/reading";

describe("reading time", () => {
  it("is never less than one minute", () => {
    expect(readingMinutes("")).toBe(1);
    expect(readingMinutes("কয়েকটি শব্দ")).toBe(1);
  });
  it("rounds to the nearest minute", () => {
    expect(readingMinutes("শব্দ ".repeat(360))).toBe(2);
    expect(readingMinutes("শব্দ ".repeat(900))).toBe(5);
  });
  it("writes the label in Bengali digits", () => {
    expect(readingLabel("শব্দ ".repeat(540))).toBe("৩ মিনিটের পাঠ");
  });
});
