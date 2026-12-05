/**
 * Public configuration, shared by the browser and the server.
 *
 * The Firebase *web* config is public by design (it ships in every browser bundle), so keeping a fallback here is
 * safe. It means the site still starts when a host forgot to set the NEXT_PUBLIC_* variables.
 * Each variable is written as a literal `process.env.NEXT_PUBLIC_…`: Next.js only inlines it into the browser
 * bundle when it is spelled out like that, so do not build these names dynamically.
 */
const pick = (value: string | undefined, fallback: string) => value?.trim().replace(/^["']|["']$/g, "") || fallback;

export const firebaseConfig = {
  apiKey: pick(process.env.NEXT_PUBLIC_FIREBASE_API_KEY, "AIzaSyBmm1Y2yDS7p1gursNPOCmL4JLZg-U_qJc"),
  authDomain: pick(process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN, "ssc-batch2k25.firebaseapp.com"),
  projectId: pick(process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID, "ssc-batch2k25"),
  storageBucket: pick(process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET, "ssc-batch2k25.firebasestorage.app"),
  messagingSenderId: pick(process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID, "75018525804"),
  appId: pick(process.env.NEXT_PUBLIC_FIREBASE_APP_ID, "1:75018525804:web:6bdfcb0e78b972e4760c49"),
};

// A host name without "https://" is a common slip, and `new URL()` in the layout would crash the whole site on it.
const withProtocol = (url: string) => (/^https?:\/\//i.test(url) ? url : `https://${url}`);
export const SITE_URL = withProtocol(pick(process.env.NEXT_PUBLIC_SITE_URL, "http://localhost:3000")).replace(/\/+$/, "");
export const SITE_NAME = "SSC Batch 2K25";
export const TAGLINE = "আমাদের স্মৃতি। আমাদের কমিউনিটি। আমাদের পরিচয়।";

/** Link to this project's Firestore data page in the Firebase console (used by the first-admin guide). */
export const CONSOLE_DATA_URL = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/firestore/databases/-default-/data`;
export const CONSOLE_RULES_URL = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/firestore/databases/-default-/rules`;

/**
 * Server only. Where the Firestore REST API lives. When FIRESTORE_EMULATOR_HOST is set (the Firebase emulator, or the
 * fake server used by the browser tests) the same REST calls go there instead of to Google.
 */
export function firestoreRestBase(): string {
  const host = process.env.FIRESTORE_EMULATOR_HOST;
  const root = host ? `http://${host}` : "https://firestore.googleapis.com";
  return `${root}/v1/projects/${firebaseConfig.projectId}/databases/(default)/documents`;
}
