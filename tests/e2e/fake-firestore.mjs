/**
 * A tiny stand-in for the Firestore REST API: just the three calls src/lib/firestore-rest.ts makes (runQuery,
 * runAggregationQuery and a single-document GET), answering from the small data set below. It lets the smoke test
 * prove that a built site really reads Firestore and renders what it finds, with no Firebase account and no emulator.
 */
import http from "node:http";

const day = 86_400_000;
const at = (days) => ({ __ts: new Date(Date.now() + days * day).toISOString() });
const person = (name, roll, extra = {}) => ({ name, roll, school: "ঢাকা কলেজিয়েট স্কুল", district: "ঢাকা", group: "বিজ্ঞান", passingYear: 2025, bio: "পুরনো বন্ধুদের সাথে আবার যোগাযোগ করতে চাই।", visibility: "public", verified: true, createdAt: at(-30), updatedAt: at(-2), ...extra });

export const SEED = {
  publicProfiles: {
    "u-rahim": person("রহিম উদ্দিন", "১"),
    "u-karim": person("করিম হোসেন", "২"),
    "u-members-only": person("নাজমা আক্তার", "৩", { visibility: "members" }),
    "u-unverified": person("সুমন মিয়া", "৪", { verified: false }),
  },
  events: {
    "ev-1": { title: "ব্যাচ রিইউনিয়ন ২০২৭", venue: "স্কুল মাঠ", description: "সবাই একসাথে হব।", startsAt: at(20), capacity: 40, registeredCount: 3, createdAt: at(-5) },
    "ev-0": { title: "বিদায়ী অনুষ্ঠান", venue: "স্কুল মিলনায়তন", startsAt: at(-120), capacity: 0, registeredCount: 8, createdAt: at(-150) },
  },
  blogPosts: {
    "b-1": { title: "স্কুলের শেষ দিনটি", body: "সেদিনের কথা ভুলব না।\n\n## যা মনে পড়ে\n\nটিফিনের ঘণ্টা বাজলেই মাঠে ছুটতাম।", excerpt: "সেদিনের কথা ভুলব না।", authorId: "u-rahim", authorName: "রহিম উদ্দিন", status: "published", createdAt: at(-9), publishedAt: at(-8) },
    "b-draft": { title: "এখনো খসড়া", body: "লেখা চলছে।", authorId: "u-karim", authorName: "করিম হোসেন", status: "draft", createdAt: at(-1) },
  },
  announcements: {
    "n-1": { title: "রিইউনিয়নের নিবন্ধন শুরু", body: "এই মাসের শেষ পর্যন্ত নাম লেখানো যাবে।", pinned: true, publishedAt: at(-1) },
  },
  galleryPhotos: {
    "p-1": { url: "https://i.ibb.co/seed/p1.jpg", thumb: "https://i.ibb.co/seed/p1t.jpg", w: 1200, h: 800, caption: "টিফিনের আড্ডা", category: "বন্ধুরা", ownerId: "u-karim", ownerName: "করিম হোসেন", status: "approved", createdAt: at(-3) },
    "p-pending": { url: "https://i.ibb.co/seed/p2.jpg", thumb: "https://i.ibb.co/seed/p2t.jpg", w: 800, h: 600, caption: "এখনো অনুমোদন হয়নি", category: "অন্যান্য", ownerId: "u-rahim", ownerName: "রহিম উদ্দিন", status: "pending", createdAt: at(-1) },
  },
  siteSettings: {
    stats: { members: 2 },
    home: { heroTitle: "আমাদের ব্যাচের ঠিকানা", heroText: "পুরনো বন্ধুদের খুঁজে নিন, স্মৃতির ছবি দেখুন।" },
    contact: { email: "hello@example.com" },
  },
};

const encode = (v) => {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === "string") return { stringValue: v };
  if (typeof v === "boolean") return { booleanValue: v };
  if (typeof v === "number") return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (v.__ts) return { timestampValue: v.__ts };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(encode) } };
  return { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, encode(x)])) } };
};
const plain = (v) => (v && v.__ts ? Date.parse(v.__ts) : v);
const param = (v) => {
  if ("stringValue" in v) return v.stringValue;
  if ("integerValue" in v) return Number(v.integerValue);
  if ("doubleValue" in v) return v.doubleValue;
  if ("booleanValue" in v) return v.booleanValue;
  if ("timestampValue" in v) return Date.parse(v.timestampValue);
  return null;
};
const toDoc = (col, id, data) => ({ name: `projects/p/databases/(default)/documents/${col}/${id}`, fields: Object.fromEntries(Object.entries(data).map(([k, v]) => [k, encode(v)])) });

function matches(data, filter) {
  if (filter.compositeFilter) return filter.compositeFilter.filters.every((f) => matches(data, f));
  const { field, op, value } = filter.fieldFilter;
  const a = plain(data[field.fieldPath]);
  const b = param(value);
  switch (op) {
    case "EQUAL": return a === b;
    case "NOT_EQUAL": return a !== b;
    case "LESS_THAN": return a < b;
    case "LESS_THAN_OR_EQUAL": return a <= b;
    case "GREATER_THAN": return a > b;
    case "GREATER_THAN_OR_EQUAL": return a >= b;
    default: return false;
  }
}

function run(query) {
  const collection = query.from[0].collectionId;
  let rows = Object.entries(SEED[collection] ?? {}).map(([id, data]) => ({ id, data }));
  if (query.where) rows = rows.filter((r) => matches(r.data, query.where));
  // like Firestore, ordering by a field leaves out documents that do not have it
  for (const o of query.orderBy ?? []) rows = rows.filter((r) => r.data[o.field.fieldPath] !== undefined);
  rows.sort((x, y) => {
    for (const o of query.orderBy ?? []) {
      const a = plain(x.data[o.field.fieldPath]);
      const b = plain(y.data[o.field.fieldPath]);
      if (a !== b) return (a < b ? -1 : 1) * (o.direction === "DESCENDING" ? -1 : 1);
    }
    return 0;
  });
  if (query.limit) rows = rows.slice(0, query.limit);
  return { collection, rows };
}

/** Starts the fake on `port` (0 picks a free one) and resolves with the server and the port it got. */
export function startFakeFirestore(port = 0) {
  const server = http.createServer((req, res) => {
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      const url = new URL(req.url, "http://fake");
      const send = (status, json) => {
        res.writeHead(status, { "content-type": "application/json" });
        res.end(JSON.stringify(json));
      };
      try {
        const now = new Date().toISOString();
        if (req.method === "POST" && url.pathname.endsWith(":runQuery")) {
          const query = JSON.parse(body).structuredQuery;
          const { collection, rows } = run(query);
          const keep = query.select?.fields?.map((f) => f.fieldPath);
          if (!rows.length) return send(200, [{ readTime: now }]);
          return send(200, rows.map((r) => ({ document: toDoc(collection, r.id, keep ? Object.fromEntries(Object.entries(r.data).filter(([k]) => keep.includes(k))) : r.data), readTime: now })));
        }
        if (req.method === "POST" && url.pathname.endsWith(":runAggregationQuery")) {
          const { rows } = run(JSON.parse(body).structuredAggregationQuery.structuredQuery);
          return send(200, [{ result: { aggregateFields: { n: { integerValue: String(rows.length) } } }, readTime: now }]);
        }
        const one = url.pathname.match(/\/documents\/([^/]+)\/([^/]+)$/);
        if (req.method === "GET" && one) {
          const id = decodeURIComponent(one[2]);
          const data = SEED[one[1]]?.[id];
          return data ? send(200, toDoc(one[1], id, data)) : send(404, { error: { code: 404, status: "NOT_FOUND", message: "not found" } });
        }
        send(400, { error: { status: "INVALID_ARGUMENT", message: "the fake does not support this call" } });
      } catch (e) {
        send(500, { error: { status: "INTERNAL", message: String(e) } });
      }
    });
  });
  return new Promise((resolve) => server.listen(port, "127.0.0.1", () => resolve({ server, port: server.address().port })));
}
