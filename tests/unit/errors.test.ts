import { describe, expect, it } from "vitest";
import { explain, FALLBACK } from "@/lib/errors";

describe("explain", () => {
  it("translates Firestore codes, with or without the prefix", () => {
    expect(explain({ code: "permission-denied" }).message).toContain("অনুমতি");
    expect(explain({ code: "firestore/permission-denied" }).code).toBe("permission-denied");
    expect(explain({ code: "permission-denied" }).hint).toBeTruthy();
  });
  it("translates sign-in errors without revealing which part was wrong", () => {
    const a = explain({ code: "auth/wrong-password" }).message;
    expect(a).toBe(explain({ code: "auth/user-not-found" }).message);
    expect(a).toBe(explain({ code: "auth/invalid-credential" }).message);
  });
  it("passes through Bengali messages written by our own code", () => {
    expect(explain(new Error("ছবিটি অনেক বড়।")).message).toBe("ছবিটি অনেক বড়।");
  });
  it("never shows raw English errors to people", () => {
    const e = explain(new Error("TypeError: cannot read properties of undefined"));
    expect(e.message).toBe(FALLBACK);
    expect(explain("boom").message).toBe(FALLBACK);
    expect(explain(null).message).toBe(FALLBACK);
    expect(explain(undefined).code).toBe("unknown");
  });
});
