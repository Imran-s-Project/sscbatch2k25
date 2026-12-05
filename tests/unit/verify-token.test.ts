import { SignJWT, createLocalJWKSet, exportJWK, generateKeyPair, type JWK } from "jose";
import { beforeAll, describe, expect, it } from "vitest";
import { firebaseConfig } from "@/lib/config";
import { bearer, createLimiter, verifyIdToken } from "@/lib/verify-token";

const project = firebaseConfig.projectId;
let keys: ReturnType<typeof createLocalJWKSet>;
let privateKey: CryptoKey;
let otherKey: CryptoKey;

async function sign(claims: Record<string, unknown>, opts: { issuer?: string; audience?: string; expires?: string; key?: CryptoKey; subject?: string | null } = {}) {
  const jwt = new SignJWT(claims)
    .setProtectedHeader({ alg: "RS256", kid: "test" })
    .setIssuer(opts.issuer ?? `https://securetoken.google.com/${project}`)
    .setAudience(opts.audience ?? project)
    .setIssuedAt()
    .setExpirationTime(opts.expires ?? "1h");
  if (opts.subject !== null) jwt.setSubject(opts.subject ?? "uid-1");
  return jwt.sign(opts.key ?? privateKey);
}

beforeAll(async () => {
  const pair = await generateKeyPair("RS256");
  privateKey = pair.privateKey;
  otherKey = (await generateKeyPair("RS256")).privateKey;
  const jwk: JWK = { ...(await exportJWK(pair.publicKey)), kid: "test", alg: "RS256", use: "sig" };
  keys = createLocalJWKSet({ keys: [jwk] });
});

describe("verifyIdToken", () => {
  it("accepts a token signed for this project", async () => {
    const caller = await verifyIdToken(await sign({ email: "a@b.com", email_verified: true }), keys);
    expect(caller).toEqual({ uid: "uid-1", email: "a@b.com", emailVerified: true });
  });
  it("reports an unverified email as unverified", async () => {
    expect((await verifyIdToken(await sign({ email: "a@b.com" }), keys))?.emailVerified).toBe(false);
  });
  it("rejects a token for another project", async () => {
    expect(await verifyIdToken(await sign({}, { audience: "someone-else" }), keys)).toBeNull();
    expect(await verifyIdToken(await sign({}, { issuer: "https://securetoken.google.com/someone-else" }), keys)).toBeNull();
  });
  it("rejects a token signed with a different key", async () => {
    expect(await verifyIdToken(await sign({}, { key: otherKey }), keys)).toBeNull();
  });
  it("rejects an expired token", async () => {
    expect(await verifyIdToken(await sign({}, { expires: "-1m" }), keys)).toBeNull();
  });
  it("rejects a token without a subject", async () => {
    expect(await verifyIdToken(await sign({}, { subject: null }), keys)).toBeNull();
  });
  it("rejects junk, empty and oversized input", async () => {
    expect(await verifyIdToken("", keys)).toBeNull();
    expect(await verifyIdToken("not.a.jwt", keys)).toBeNull();
    expect(await verifyIdToken("a".repeat(5000), keys)).toBeNull();
  });
});

describe("bearer", () => {
  it("pulls the token out of the header", () => {
    expect(bearer(new Request("http://x", { headers: { authorization: "Bearer abc.def" } }))).toBe("abc.def");
    expect(bearer(new Request("http://x", { headers: { authorization: "bearer  abc" } }))).toBe("abc");
    expect(bearer(new Request("http://x"))).toBe("");
  });
});

describe("createLimiter", () => {
  it("allows a burst up to the limit, then refuses", () => {
    const hit = createLimiter(3, 1000);
    expect([hit("a", 0), hit("a", 1), hit("a", 2), hit("a", 3)]).toEqual([true, true, true, false]);
  });
  it("counts each key separately", () => {
    const hit = createLimiter(1, 1000);
    expect(hit("a", 0)).toBe(true);
    expect(hit("b", 0)).toBe(true);
    expect(hit("a", 1)).toBe(false);
  });
  it("lets people back in once the window has passed", () => {
    const hit = createLimiter(1, 1000);
    expect(hit("a", 0)).toBe(true);
    expect(hit("a", 999)).toBe(false);
    expect(hit("a", 1000)).toBe(true);
  });
});
