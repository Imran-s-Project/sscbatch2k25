/**
 * Reads public data from Firestore over its REST API, from the server, with no service-account key.
 *
 * Requests carry only the public web API key, so Firestore Security Rules decide what may be read — exactly as they do
 * for a signed-out visitor in the browser. A page can therefore never leak something the rules keep private, and the
 * site works the moment the rules are deployed, without any server secret.
 */
import { firebaseConfig, firestoreRestBase } from "./config";

type FsValue = {
  nullValue?: null;
  booleanValue?: boolean;
  integerValue?: string;
  doubleValue?: number;
  timestampValue?: string;
  stringValue?: string;
  bytesValue?: string;
  referenceValue?: string;
  geoPointValue?: { latitude: number; longitude: number };
  arrayValue?: { values?: FsValue[] };
  mapValue?: { fields?: Record<string, FsValue> };
};
type FsDocument = { name: string; fields?: Record<string, FsValue> };

export type RestDoc = { id: string; data: Record<string, unknown> };

/** `code` is the lower-case Firestore status, e.g. "permission-denied" or "failed-precondition". */
export class FirestoreRestError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
    this.name = "FirestoreRestError";
  }
}

export function decodeValue(v: FsValue): unknown {
  if ("stringValue" in v) return v.stringValue;
  if ("integerValue" in v) return Number(v.integerValue);
  if ("doubleValue" in v) return v.doubleValue;
  if ("booleanValue" in v) return v.booleanValue;
  if ("timestampValue" in v) return v.timestampValue; // kept as an ISO string so it can cross to client components
  if ("nullValue" in v) return null;
  if ("mapValue" in v) return decodeFields(v.mapValue?.fields);
  if ("arrayValue" in v) return (v.arrayValue?.values ?? []).map(decodeValue);
  if ("geoPointValue" in v) return v.geoPointValue;
  if ("referenceValue" in v) return v.referenceValue;
  if ("bytesValue" in v) return v.bytesValue;
  return undefined;
}

export function decodeFields(fields: Record<string, FsValue> = {}): Record<string, unknown> {
  return Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, decodeValue(v)]));
}

export const decodeDoc = (doc: FsDocument): RestDoc => ({ id: doc.name.split("/").pop() ?? "", data: decodeFields(doc.fields) });

export function encodeValue(v: unknown): FsValue {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === "string") return { stringValue: v };
  if (typeof v === "boolean") return { booleanValue: v };
  if (typeof v === "number") return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (v instanceof Date) return { timestampValue: v.toISOString() };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(encodeValue) } };
  throw new Error(`Unsupported Firestore value: ${typeof v}`);
}

export type Op = "==" | "!=" | "<" | "<=" | ">" | ">=" | "in" | "array-contains";
export type Where = readonly [field: string, op: Op, value: unknown];
export type OrderBy = readonly [field: string, direction?: "asc" | "desc"];
export type QueryOptions = {
  where?: readonly Where[];
  orderBy?: readonly OrderBy[];
  limit?: number;
  /** Only return these fields (smaller responses). */
  select?: readonly string[];
  /** Seconds the response may be reused by Next.js's data cache. Default 60. */
  revalidate?: number;
};

const OPS: Record<Op, string> = {
  "==": "EQUAL",
  "!=": "NOT_EQUAL",
  "<": "LESS_THAN",
  "<=": "LESS_THAN_OR_EQUAL",
  ">": "GREATER_THAN",
  ">=": "GREATER_THAN_OR_EQUAL",
  in: "IN",
  "array-contains": "ARRAY_CONTAINS",
};

export function buildQuery(collection: string, o: QueryOptions = {}) {
  const filters = (o.where ?? []).map(([field, op, value]) => ({
    fieldFilter: { field: { fieldPath: field }, op: OPS[op], value: encodeValue(value) },
  }));
  const q: Record<string, unknown> = { from: [{ collectionId: collection }] };
  if (filters.length === 1) q.where = filters[0];
  else if (filters.length > 1) q.where = { compositeFilter: { op: "AND", filters } };
  if (o.orderBy?.length) {
    q.orderBy = o.orderBy.map(([field, dir]) => ({ field: { fieldPath: field }, direction: dir === "desc" ? "DESCENDING" : "ASCENDING" }));
  }
  if (o.limit) q.limit = o.limit;
  if (o.select) q.select = { fields: o.select.map((fieldPath) => ({ fieldPath })) };
  return q;
}

const key = () => `key=${encodeURIComponent(firebaseConfig.apiKey)}`;
const TIMEOUT_MS = 8000;

async function toError(res: Response): Promise<FirestoreRestError> {
  let status = "unknown";
  let message = res.statusText || `HTTP ${res.status}`;
  try {
    const json = await res.json();
    const e = Array.isArray(json) ? json[0]?.error : json?.error;
    if (e?.status) status = String(e.status).toLowerCase().replace(/_/g, "-");
    if (e?.message) message = String(e.message);
  } catch {
    /* body was not JSON */
  }
  return new FirestoreRestError(res.status, status, message);
}

async function post(path: string, body: unknown, revalidate: number) {
  const res = await fetch(`${firestoreRestBase()}${path}?${key()}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(TIMEOUT_MS),
    next: { revalidate },
  });
  if (!res.ok) throw await toError(res);
  return res.json();
}

async function fetchQuery(collection: string, options: QueryOptions, revalidate: number): Promise<RestDoc[]> {
  const rows: { document?: FsDocument }[] = await post(":runQuery", { structuredQuery: buildQuery(collection, options) }, revalidate);
  return rows.flatMap((r) => (r.document ? [decodeDoc(r.document)] : []));
}

const compare = (a: unknown, b: unknown) => {
  if (a === b) return 0;
  if (a === undefined || a === null) return 1;
  if (b === undefined || b === null) return -1;
  return (a as string | number) < (b as string | number) ? -1 : 1;
};

export function sortDocs(docs: RestDoc[], orderBy: readonly OrderBy[]): RestDoc[] {
  return [...docs].sort((x, y) => {
    for (const [field, dir] of orderBy) {
      const c = compare(x.data[field], y.data[field]);
      if (c) return dir === "desc" ? -c : c;
    }
    return 0;
  });
}

/** How many documents to pull when a missing index forces us to sort here instead of in Firestore. */
const FALLBACK_LIMIT = 400;

export async function runQuery(collection: string, options: QueryOptions = {}): Promise<RestDoc[]> {
  const revalidate = options.revalidate ?? 60;
  try {
    return await fetchQuery(collection, options, revalidate);
  } catch (e) {
    // A missing composite index must not take a public page down: ask again without the ordering and sort here.
    if (e instanceof FirestoreRestError && e.code === "failed-precondition" && options.orderBy?.length) {
      const docs = await fetchQuery(collection, { ...options, orderBy: undefined, limit: FALLBACK_LIMIT }, revalidate);
      return sortDocs(docs, options.orderBy).slice(0, options.limit);
    }
    throw e;
  }
}

export async function countDocs(collection: string, where: readonly Where[] = [], revalidate = 60): Promise<number> {
  const json = await post(
    ":runAggregationQuery",
    { structuredAggregationQuery: { structuredQuery: buildQuery(collection, { where }), aggregations: [{ count: {}, alias: "n" }] } },
    revalidate,
  );
  return Number(json?.[0]?.result?.aggregateFields?.n?.integerValue ?? 0);
}

/** One document by path ("events/abc"). Returns null when it does not exist. Throws for any other failure, including permission-denied. */
export async function getDocument(path: string, revalidate = 60): Promise<RestDoc | null> {
  const res = await fetch(`${firestoreRestBase()}/${path}?${key()}`, { signal: AbortSignal.timeout(TIMEOUT_MS), next: { revalidate } });
  if (res.status === 404) return null;
  if (!res.ok) throw await toError(res);
  return decodeDoc(await res.json());
}
