/**
 * Verifies a Firebase ID token on the server without a service account.
 *
 * Firebase signs ID tokens with Google's public keys, so checking one needs only the project id — no secret.
 * (This is what lets the upload route work even when no FIREBASE_PRIVATE_KEY is configured anywhere.)
 */
import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from "jose";
import { firebaseConfig } from "./config";

export type Caller = { uid: string; email?: string; emailVerified: boolean };

const GOOGLE_JWKS = new URL("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com");
let remote: JWTVerifyGetKey | undefined;

export async function verifyIdToken(token: string, keys?: JWTVerifyGetKey): Promise<Caller | null> {
  if (!token || token.length > 4096) return null;
  try {
    const { payload } = await jwtVerify(token, keys ?? (remote ??= createRemoteJWKSet(GOOGLE_JWKS)), {
      issuer: `https://securetoken.google.com/${firebaseConfig.projectId}`,
      audience: firebaseConfig.projectId,
      algorithms: ["RS256"],
    });
    if (typeof payload.sub !== "string" || !payload.sub) return null;
    return { uid: payload.sub, email: typeof payload.email === "string" ? payload.email : undefined, emailVerified: payload.email_verified === true };
  } catch {
    return null;
  }
}

/** The token from an `Authorization: Bearer …` header, or an empty string. */
export const bearer = (req: Request) => (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "").trim();

/** A tiny in-memory limiter (per server instance): at most `max` hits per `windowMs` for each key. */
export function createLimiter(max: number, windowMs: number) {
  const hits = new Map<string, number[]>();
  return (key: string, now = Date.now()): boolean => {
    const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
    if (recent.length >= max) {
      hits.set(key, recent);
      return false;
    }
    recent.push(now);
    hits.set(key, recent);
    if (hits.size > 5000) for (const [k, v] of hits) if (!v.some((t) => now - t < windowMs)) hits.delete(k);
    return true;
  };
}
