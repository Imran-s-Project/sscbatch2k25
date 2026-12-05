import { getApp, getApps, initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore, initializeFirestore, type Firestore } from "firebase/firestore";
import { firebaseConfig } from "./config";

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

let db: Firestore | undefined;

/** Lazy getters: only called in the browser, so the build never starts Firebase Auth or Firestore. */
export const authClient = () => getAuth(app);

export function dbClient(): Firestore {
  if (db) return db;
  try {
    db = initializeFirestore(app, {
      ignoreUndefinedProperties: true,
      // Some mobile networks and proxies break Firestore's streaming connection. This quietly falls back to long polling.
      experimentalAutoDetectLongPolling: true,
    });
  } catch {
    db = getFirestore(app); // already initialised (hot reload)
  }
  return db;
}
