import { afterEach, describe, expect, it, vi } from "vitest";

async function load(env: Record<string, string | undefined>) {
  vi.resetModules();
  for (const [k, v] of Object.entries(env)) {
    if (v === undefined) vi.stubEnv(k, undefined as unknown as string);
    else vi.stubEnv(k, v);
  }
  return import("@/lib/config");
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("config", () => {
  it("starts even when no environment variable is set", async () => {
    const c = await load({ NEXT_PUBLIC_SITE_URL: "", NEXT_PUBLIC_FIREBASE_PROJECT_ID: "" });
    expect(c.firebaseConfig.projectId).toBeTruthy();
    expect(c.SITE_URL).toBe("http://localhost:3000");
  });
  it("adds https:// when a host forgot it and trims trailing slashes", async () => {
    expect((await load({ NEXT_PUBLIC_SITE_URL: "example.com/" })).SITE_URL).toBe("https://example.com");
    expect((await load({ NEXT_PUBLIC_SITE_URL: "http://example.com//" })).SITE_URL).toBe("http://example.com");
  });
  it("strips quotes pasted into a host's dashboard", async () => {
    expect((await load({ NEXT_PUBLIC_FIREBASE_PROJECT_ID: '"my-project"' })).firebaseConfig.projectId).toBe("my-project");
  });
  it("points the REST client at the emulator when asked", async () => {
    const c = await load({ FIRESTORE_EMULATOR_HOST: "127.0.0.1:8080", NEXT_PUBLIC_FIREBASE_PROJECT_ID: "demo" });
    expect(c.firestoreRestBase()).toBe("http://127.0.0.1:8080/v1/projects/demo/databases/(default)/documents");
    const live = await load({ FIRESTORE_EMULATOR_HOST: "", NEXT_PUBLIC_FIREBASE_PROJECT_ID: "demo" });
    expect(live.firestoreRestBase()).toBe("https://firestore.googleapis.com/v1/projects/demo/databases/(default)/documents");
  });
});
