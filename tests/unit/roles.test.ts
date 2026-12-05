import { describe, expect, it } from "vitest";
import { can, isRole, isStaff, PERMS, ROLES } from "@/lib/roles";

describe("roles", () => {
  it("knows the five staff roles", () => {
    expect(ROLES).toEqual(["superAdmin", "admin", "moderator", "editor", "galleryManager"]);
    expect(isRole("admin")).toBe(true);
    expect(isRole("student")).toBe(false);
    expect(isRole(undefined)).toBe(false);
  });
  it("gives the super admin everything", () => {
    for (const perm of Object.keys(PERMS) as (keyof typeof PERMS)[]) expect(can("superAdmin", perm)).toBe(true);
  });
  it("keeps each helper role to its own area", () => {
    expect(can("galleryManager", "gallery")).toBe(true);
    expect(can("galleryManager", "members")).toBe(false);
    expect(can("editor", "blog")).toBe(true);
    expect(can("editor", "notices")).toBe(true);
    expect(can("editor", "events")).toBe(false);
    expect(can("moderator", "messages")).toBe(true);
    expect(can("moderator", "settings")).toBe(false);
    expect(can("admin", "roles")).toBe(false);
  });
  it("lets only the super admin manage roles", () => {
    expect(ROLES.filter((r) => can(r, "roles"))).toEqual(["superAdmin"]);
  });
  it("denies everyone without a role", () => {
    expect(can(null, "overview")).toBe(false);
    expect(can(undefined, "overview")).toBe(false);
    expect(isStaff(null)).toBe(false);
    expect(isStaff("moderator")).toBe(true);
    expect(isStaff("editor")).toBe(false);
  });
  it("matches the Firestore rules table", async () => {
    const { readFileSync } = await import("node:fs");
    const rules = readFileSync(new URL("../../firestore.rules", import.meta.url), "utf8");
    const helper: Record<string, string> = { members: "canMembers", roles: "canRoles", gallery: "canGallery", blog: "canBlog", notices: "canNotices", events: "canEvents", messages: "canMessages", settings: "canSettings", audit: "canAudit" };
    for (const [perm, fn] of Object.entries(helper)) {
      const line = rules.split("\n").find((l) => l.includes(`function ${fn}()`));
      expect(line, fn).toBeTruthy();
      const inRules = [...line!.matchAll(/'(\w+)'/g)].map((m) => m[1]).sort();
      expect(inRules, perm).toEqual([...PERMS[perm as keyof typeof PERMS]].sort());
    }
  });
});
