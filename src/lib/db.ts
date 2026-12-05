"use client";
/** Small helpers for talking to Firestore from the browser. */
import { Timestamp, addDoc, collection, documentId, getDocs, limit as fsLimit, orderBy as fsOrderBy, query, serverTimestamp, where, type Firestore, type WhereFilterOp } from "firebase/firestore";
import { authClient, dbClient } from "./firebase";

type SnapLike = { id: string; data(): unknown };

const isTimestamp = (v: unknown): v is Timestamp => v instanceof Timestamp || (typeof v === "object" && v !== null && typeof (v as Timestamp).toDate === "function" && "seconds" in v);

/** A snapshot as a plain object with `id`, where every Timestamp has become an ISO string. */
export function plain<T = Record<string, unknown>>(snap: SnapLike): T & { id: string } {
  const raw = (snap.data() ?? {}) as Record<string, unknown>;
  const out: Record<string, unknown> = { id: snap.id };
  for (const [k, v] of Object.entries(raw)) out[k] = isTimestamp(v) ? v.toDate().toISOString() : v;
  return out as T & { id: string };
}

export const chunk = <T,>(items: readonly T[], size: number): T[][] => {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
};

/** Loads several documents of one collection by id (Firestore allows 30 ids per `in` query). */
export async function getByIds<T = Record<string, unknown>>(db: Firestore, name: string, ids: readonly string[]): Promise<(T & { id: string })[]> {
  const unique = [...new Set(ids)];
  const parts = await Promise.all(chunk(unique, 30).map((part) => getDocs(query(collection(db, name), where(documentId(), "in", part)))));
  return parts.flatMap((snap) => snap.docs.map((d) => plain<T>(d)));
}

export type Cond = readonly [field: string, op: WhereFilterOp, value: unknown];
export type ListOptions = { where?: readonly Cond[]; orderBy?: readonly [field: string, direction?: "asc" | "desc"]; limit?: number };

const DEFAULT_LIMIT = 500;

const compare = (a: unknown, b: unknown) => {
  if (a === b) return 0;
  if (a === undefined || a === null) return 1;
  if (b === undefined || b === null) return -1;
  return (a as string | number) < (b as string | number) ? -1 : 1;
};

/**
 * Lists documents of a collection as plain objects (with `id`, timestamps as ISO strings).
 * Firestore needs a composite index for "filter + order"; until the indexes are deployed that query fails with
 * `failed-precondition`. Instead of breaking the screen, this retries without the ordering and sorts here.
 * Every list is capped (default 500) so a screen can never pull an unbounded collection.
 */
export async function listDocs<T = Record<string, unknown>>(name: string, { where: conds = [], orderBy, limit: max = DEFAULT_LIMIT }: ListOptions = {}): Promise<(T & { id: string })[]> {
  const filters = conds.map(([field, op, value]) => where(field, op, value));
  const ref = collection(dbClient(), name);
  try {
    const parts = [...filters, ...(orderBy ? [fsOrderBy(orderBy[0], orderBy[1] ?? "asc")] : []), fsLimit(max)];
    const snap = await getDocs(query(ref, ...parts));
    return snap.docs.map((d) => plain<T>(d));
  } catch (e) {
    if (!orderBy || (e as { code?: string })?.code !== "failed-precondition") throw e;
    const snap = await getDocs(query(ref, ...filters, fsLimit(DEFAULT_LIMIT)));
    const [field, dir = "asc"] = orderBy;
    const rows = snap.docs.map((d) => plain<T>(d) as T & { id: string });
    rows.sort((x, y) => {
      const c = compare((x as Record<string, unknown>)[field], (y as Record<string, unknown>)[field]);
      return dir === "desc" ? -c : c;
    });
    return rows.slice(0, max);
  }
}

/** Writes one line to the audit trail. Never throws: a logging hiccup must not undo a real action. */
export async function logAudit(action: string, target: string): Promise<void> {
  try {
    const user = authClient().currentUser;
    if (!user) return;
    await addDoc(collection(dbClient(), "adminAuditLogs"), {
      adminId: user.uid,
      adminName: (user.displayName || user.email || "").slice(0, 80),
      action: action.slice(0, 60),
      target: target.slice(0, 200),
      at: serverTimestamp(),
    });
  } catch {
    /* best effort */
  }
}

/** Asks the server to refresh cached public pages after a change, so visitors see it at once. Never throws. */
export async function refreshPublic(...paths: string[]): Promise<void> {
  try {
    const token = await authClient().currentUser?.getIdToken();
    if (!token) return;
    await fetch("/api/revalidate", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
      body: JSON.stringify({ paths }),
    });
  } catch {
    /* the page will refresh on its own within a minute or two */
  }
}
