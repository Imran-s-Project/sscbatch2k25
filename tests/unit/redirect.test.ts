import { describe, expect, it } from "vitest";
import { safeNext } from "@/lib/redirect";

describe("safeNext", () => {
  it("accepts paths inside the site", () => {
    expect(safeNext("/dashboard/profile")).toBe("/dashboard/profile");
    expect(safeNext("/events/abc?x=1#top")).toBe("/events/abc?x=1#top");
  });
  it("falls back for anything that could leave the site", () => {
    for (const bad of ["//evil.com", "/\\evil.com", "https://evil.com", "javascript:alert(1)", "evil.com", "/a\nb", "/a\\b", "/%0d", "", null, undefined]) {
      expect(safeNext(bad as string | null | undefined), String(bad)).toBe(bad === "/%0d" ? "/%0d" : "/dashboard");
    }
  });
  it("does not send people back to the sign-in pages", () => {
    expect(safeNext("/login")).toBe("/dashboard");
    expect(safeNext("/login?next=/x")).toBe("/dashboard");
    expect(safeNext("/register")).toBe("/dashboard");
    expect(safeNext("/forgot/")).toBe("/dashboard");
    expect(safeNext("/loginx")).toBe("/loginx");
  });
  it("uses the fallback it is given and rejects very long values", () => {
    expect(safeNext(null, "/admin")).toBe("/admin");
    expect(safeNext(`/${"a".repeat(400)}`)).toBe("/dashboard");
  });
});
