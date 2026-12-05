import type { Role } from "./types";

export const ROLES: Role[] = ["superAdmin", "admin", "moderator", "editor", "galleryManager"];

/**
 * Who may open which admin area. The Firestore rules enforce the very same table, so this list only decides what the
 * interface shows; it is never the security boundary.
 */
export const PERMS = {
  overview: ["superAdmin", "admin", "moderator", "editor", "galleryManager"],
  members: ["superAdmin", "admin", "moderator"],
  roles: ["superAdmin"],
  gallery: ["superAdmin", "admin", "moderator", "galleryManager"],
  blog: ["superAdmin", "admin", "editor"],
  notices: ["superAdmin", "admin", "editor"],
  events: ["superAdmin", "admin"],
  messages: ["superAdmin", "admin", "moderator"],
  settings: ["superAdmin", "admin"],
  audit: ["superAdmin", "admin"],
} as const satisfies Record<string, readonly Role[]>;

export type Perm = keyof typeof PERMS;

export const isRole = (v: unknown): v is Role => typeof v === "string" && (ROLES as string[]).includes(v);

export const can = (role: Role | null | undefined, perm: Perm): boolean => !!role && (PERMS[perm] as readonly string[]).includes(role);

/** Staff may moderate members; the other roles manage one area each. */
export const isStaff = (role: Role | null | undefined) => can(role, "members");
