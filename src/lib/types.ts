/**
 * Shared document shapes. Every date is an ISO-8601 string, whether the document came from the server (Firestore REST)
 * or from the browser SDK (see `plain()` in db.ts), so the same objects can be passed from server to client components.
 */
export type Visibility = "private" | "members" | "public";
export type AccountStatus = "pending" | "verified" | "rejected" | "suspended";
export type Role = "superAdmin" | "admin" | "moderator" | "editor" | "galleryManager";
export type Tone = "neutral" | "brand" | "ok" | "warn" | "bad";

export type Profile = {
  id: string;
  name: string;
  roll?: string;
  school?: string;
  district?: string;
  group?: string;
  passingYear?: number;
  bio?: string;
  photoUrl?: string;
  college?: string;
  facebook?: string;
  visibility: Visibility;
  verified: boolean;
  createdAt?: string;
  updatedAt?: string;
};

/** What the public directory needs. Never contains email or anything private. */
export type DirectoryEntry = Pick<Profile, "id" | "name" | "roll" | "school" | "district" | "group" | "passingYear" | "photoUrl" | "visibility" | "createdAt">;

export type Account = { id: string; email?: string; status: AccountStatus; createdAt?: string };

export type Photo = {
  id: string;
  url: string;
  thumb?: string;
  w?: number;
  h?: number;
  caption?: string;
  credit?: string;
  category: string;
  ownerId?: string;
  ownerName?: string;
  status?: "pending" | "approved" | "rejected";
  createdAt?: string;
};

export type Post = {
  id: string;
  title: string;
  body: string;
  excerpt?: string;
  authorId?: string;
  authorName?: string;
  status: "draft" | "pending" | "published" | "rejected";
  createdAt?: string;
  updatedAt?: string;
  publishedAt?: string;
  /** Why an editor sent the post back (shown to its author). */
  reviewNote?: string;
};

export type EventItem = {
  id: string;
  title: string;
  description?: string;
  venue?: string;
  startsAt: string;
  capacity: number;
  registeredCount: number;
  createdAt?: string;
};

export type Notice = { id: string; title: string; body?: string; pinned: boolean; publishedAt?: string; expiresAt?: string | null };

export type Message = { id: string; name: string; email: string; subject: string; message: string; status: "new" | "resolved"; createdAt?: string };

export type AuditLog = { id: string; adminId: string; adminName?: string; action: string; target: string; at?: string };

export type RoleDoc = { id: string; role: Role; email?: string; name?: string; updatedAt?: string };

export type HomeSettings = { heroTitle: string; heroText: string };
export type ContactSettings = { email?: string; phone?: string; address?: string; facebook?: string; hours?: string };
export type Stats = { members: number };
