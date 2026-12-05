import { describe, expect, it } from "vitest";
import { allowedPaths, MAX_PATHS } from "@/app/api/_lib/paths";

describe("allowedPaths", () => {
  it("accepts the public pages and detail pages", () => {
    expect(allowedPaths(["/", "/students", "/blog/abc123", "/events/E-1_x", "/students/u1"])).toEqual(["/", "/students", "/blog/abc123", "/events/E-1_x", "/students/u1"]);
  });
  it("ignores anything else", () => {
    expect(allowedPaths(["/admin", "/dashboard", "/api/upload", "/blog/", "/blog/../admin", "/blog/a/b", "/blog/a b", "//evil.com", "https://evil.com", 42, null, {}])).toEqual([]);
  });
  it("removes duplicates and caps the list", () => {
    expect(allowedPaths(["/", "/", "/blog"])).toEqual(["/", "/blog"]);
    const many = Array.from({ length: 30 }, (_, i) => `/blog/post${i}`);
    expect(allowedPaths(many)).toHaveLength(MAX_PATHS);
  });
  it("copes with non-arrays", () => {
    expect(allowedPaths(undefined)).toEqual([]);
    expect(allowedPaths("/")).toEqual([]);
  });
});
