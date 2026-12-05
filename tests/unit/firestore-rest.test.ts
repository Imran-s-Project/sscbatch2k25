import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildQuery, countDocs, decodeDoc, decodeValue, encodeValue, FirestoreRestError, getDocument, runQuery, sortDocs } from "@/lib/firestore-rest";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const doc = (id: string, fields: Record<string, unknown>) => ({ document: { name: `projects/p/databases/(default)/documents/events/${id}`, fields } });

let fetchMock: ReturnType<typeof vi.fn>;
beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

describe("values", () => {
  it("decodes every Firestore type we use", () => {
    expect(decodeValue({ stringValue: "ক" })).toBe("ক");
    expect(decodeValue({ integerValue: "42" })).toBe(42);
    expect(decodeValue({ doubleValue: 1.5 })).toBe(1.5);
    expect(decodeValue({ booleanValue: false })).toBe(false);
    expect(decodeValue({ nullValue: null })).toBeNull();
    expect(decodeValue({ timestampValue: "2026-12-05T11:00:00Z" })).toBe("2026-12-05T11:00:00Z");
    expect(decodeValue({ arrayValue: { values: [{ stringValue: "a" }, { integerValue: "2" }] } })).toEqual(["a", 2]);
    expect(decodeValue({ arrayValue: {} })).toEqual([]);
    expect(decodeValue({ mapValue: { fields: { a: { stringValue: "b" } } } })).toEqual({ a: "b" });
  });
  it("decodes a whole document and takes the id from its path", () => {
    expect(decodeDoc({ name: "projects/p/databases/(default)/documents/events/abc", fields: { title: { stringValue: "ক" } } })).toEqual({ id: "abc", data: { title: "ক" } });
    expect(decodeDoc({ name: "projects/p/databases/(default)/documents/events/empty" })).toEqual({ id: "empty", data: {} });
  });
  it("encodes values for query filters", () => {
    expect(encodeValue("ক")).toEqual({ stringValue: "ক" });
    expect(encodeValue(3)).toEqual({ integerValue: "3" });
    expect(encodeValue(1.5)).toEqual({ doubleValue: 1.5 });
    expect(encodeValue(true)).toEqual({ booleanValue: true });
    expect(encodeValue(null)).toEqual({ nullValue: null });
    expect(encodeValue(new Date("2026-12-05T11:00:00Z"))).toEqual({ timestampValue: "2026-12-05T11:00:00.000Z" });
    expect(encodeValue(["a"])).toEqual({ arrayValue: { values: [{ stringValue: "a" }] } });
    expect(() => encodeValue({})).toThrow();
  });
});

describe("buildQuery", () => {
  it("builds a plain collection query", () => {
    expect(buildQuery("events")).toEqual({ from: [{ collectionId: "events" }] });
  });
  it("uses one filter directly and several as AND", () => {
    const one = buildQuery("x", { where: [["status", "==", "approved"]] });
    expect(one.where).toEqual({ fieldFilter: { field: { fieldPath: "status" }, op: "EQUAL", value: { stringValue: "approved" } } });
    const two = buildQuery("x", { where: [["a", "==", 1], ["b", ">=", 2]] });
    expect((two.where as { compositeFilter: { op: string; filters: unknown[] } }).compositeFilter.op).toBe("AND");
    expect((two.where as { compositeFilter: { filters: unknown[] } }).compositeFilter.filters).toHaveLength(2);
  });
  it("adds ordering, limit and projection", () => {
    const q = buildQuery("x", { orderBy: [["createdAt", "desc"], ["name"]], limit: 5, select: ["name"] });
    expect(q.orderBy).toEqual([{ field: { fieldPath: "createdAt" }, direction: "DESCENDING" }, { field: { fieldPath: "name" }, direction: "ASCENDING" }]);
    expect(q.limit).toBe(5);
    expect(q.select).toEqual({ fields: [{ fieldPath: "name" }] });
  });
});

describe("sortDocs", () => {
  const rows = [
    { id: "a", data: { n: 2, t: "b" } },
    { id: "b", data: { n: 1, t: "b" } },
    { id: "c", data: { t: "a" } },
  ];
  it("sorts ascending with missing values last", () => {
    expect(sortDocs(rows, [["n"]]).map((r) => r.id)).toEqual(["b", "a", "c"]);
  });
  it("sorts descending and breaks ties with the next field", () => {
    expect(sortDocs(rows, [["t", "desc"], ["n", "asc"]]).map((r) => r.id)).toEqual(["b", "a", "c"]);
  });
  it("does not change the input", () => {
    const copy = [...rows];
    sortDocs(rows, [["n"]]);
    expect(rows).toEqual(copy);
  });
});

describe("runQuery", () => {
  it("posts the query with the public key and decodes the rows", async () => {
    fetchMock.mockResolvedValueOnce(json([doc("a", { title: { stringValue: "ক" } }), {}]));
    const rows = await runQuery("events", { limit: 3 });
    expect(rows).toEqual([{ id: "a", data: { title: "ক" } }]);
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toContain(":runQuery?key=");
    expect(JSON.parse(init.body).structuredQuery.limit).toBe(3);
  });
  it("turns a Firestore error into a typed error with a lower-case code", async () => {
    fetchMock.mockResolvedValueOnce(json({ error: { status: "PERMISSION_DENIED", message: "Missing or insufficient permissions." } }, 403));
    await expect(runQuery("events")).rejects.toMatchObject({ name: "FirestoreRestError", status: 403, code: "permission-denied" });
  });
  it("survives a missing index by sorting locally", async () => {
    fetchMock
      .mockResolvedValueOnce(json([{ error: { status: "FAILED_PRECONDITION", message: "needs index" } }], 400))
      .mockResolvedValueOnce(json([doc("a", { n: { integerValue: "1" } }), doc("b", { n: { integerValue: "3" } }), doc("c", { n: { integerValue: "2" } })]));
    const rows = await runQuery("events", { orderBy: [["n", "desc"]], limit: 2 });
    expect(rows.map((r) => r.id)).toEqual(["b", "c"]);
    expect(JSON.parse(fetchMock.mock.calls[1][1].body).structuredQuery.orderBy).toBeUndefined();
  });
  it("does not retry other failures", async () => {
    fetchMock.mockResolvedValueOnce(json({ error: { status: "UNAVAILABLE", message: "down" } }, 503));
    await expect(runQuery("events", { orderBy: [["n"]] })).rejects.toBeInstanceOf(FirestoreRestError);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it("copes with an error body that is not JSON", async () => {
    fetchMock.mockResolvedValueOnce(new Response("<html>bad gateway</html>", { status: 502, statusText: "Bad Gateway" }));
    await expect(runQuery("events")).rejects.toMatchObject({ status: 502, code: "unknown", message: "Bad Gateway" });
  });
});

describe("getDocument and countDocs", () => {
  it("returns null for a missing document", async () => {
    fetchMock.mockResolvedValueOnce(new Response("{}", { status: 404 }));
    expect(await getDocument("events/none")).toBeNull();
  });
  it("returns the decoded document", async () => {
    fetchMock.mockResolvedValueOnce(json({ name: "projects/p/databases/(default)/documents/events/a", fields: { title: { stringValue: "ক" } } }));
    expect(await getDocument("events/a")).toEqual({ id: "a", data: { title: "ক" } });
  });
  it("throws on a refusal instead of pretending the document is missing", async () => {
    fetchMock.mockResolvedValueOnce(json({ error: { status: "PERMISSION_DENIED", message: "no" } }, 403));
    await expect(getDocument("users/x")).rejects.toMatchObject({ code: "permission-denied" });
  });
  it("reads a count", async () => {
    fetchMock.mockResolvedValueOnce(json([{ result: { aggregateFields: { n: { integerValue: "12" } } } }]));
    expect(await countDocs("galleryPhotos", [["status", "==", "approved"]])).toBe(12);
    fetchMock.mockResolvedValueOnce(json([{}]));
    expect(await countDocs("galleryPhotos")).toBe(0);
  });
});
