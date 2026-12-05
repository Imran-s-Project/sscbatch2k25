/**
 * Turns any Firebase / network error into a Bengali sentence for people and, where useful, a hint for the site owner.
 * `explain(e).message` is safe to show to anyone. `.hint` is for admins and developers.
 */
export type Explained = { code: string; message: string; hint?: string };

const TABLE: Record<string, [message: string, hint?: string]> = {
  // Firestore
  "permission-denied": ["এই কাজের অনুমতি নেই।", "Firestore rules ডিপ্লয় করা আছে কি না দেখুন: npm run deploy:rules"],
  "failed-precondition": ["ডাটাবেসের ইনডেক্স এখনো তৈরি হয়নি।", "ইনডেক্স ডিপ্লয় করুন: npm run deploy:rules (কনসোলের এরর লিংকেও তৈরি করা যায়)।"],
  unavailable: ["সার্ভারের সাথে যোগাযোগ করা যাচ্ছে না। ইন্টারনেট সংযোগ দেখে আবার চেষ্টা করুন।"],
  "deadline-exceeded": ["অনেক সময় লেগে গেছে। আবার চেষ্টা করুন।"],
  "resource-exhausted": ["ডাটাবেসের দৈনিক সীমা শেষ হয়ে গেছে। কিছুক্ষণ পরে চেষ্টা করুন।", "Firebase কোটা শেষ। Blaze প্ল্যানে যান বা পরের দিন পর্যন্ত অপেক্ষা করুন।"],
  "not-found": ["তথ্যটি পাওয়া যায়নি।"],
  "already-exists": ["এটি আগেই আছে।"],
  aborted: ["একই সময়ে অন্য কেউ পরিবর্তন করেছে। আবার চেষ্টা করুন।"],
  unauthenticated: ["অনুগ্রহ করে লগইন করুন।"],
  // Auth
  "auth/email-already-in-use": ["এই ইমেইল দিয়ে আগেই অ্যাকাউন্ট খোলা হয়েছে।"],
  "auth/invalid-email": ["ইমেইল ঠিকানাটি সঠিক নয়।"],
  "auth/invalid-credential": ["ইমেইল বা পাসওয়ার্ড সঠিক নয়।"],
  "auth/wrong-password": ["ইমেইল বা পাসওয়ার্ড সঠিক নয়।"],
  "auth/user-not-found": ["ইমেইল বা পাসওয়ার্ড সঠিক নয়।"],
  "auth/user-disabled": ["এই অ্যাকাউন্টটি বন্ধ করা হয়েছে।"],
  "auth/weak-password": ["পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।"],
  "auth/too-many-requests": ["অনেকবার চেষ্টা হয়েছে, একটু পরে আবার চেষ্টা করুন।"],
  "auth/network-request-failed": ["ইন্টারনেট সংযোগ নেই। সংযোগ দেখে আবার চেষ্টা করুন।"],
  "auth/requires-recent-login": ["নিরাপত্তার জন্য আবার লগইন করে চেষ্টা করুন।"],
  "auth/operation-not-allowed": ["ইমেইল/পাসওয়ার্ড লগইন চালু নেই।", "Firebase Console-এর Authentication অংশে Sign-in method খুলে Email/Password চালু করুন।"],
  "auth/unauthorized-domain": ["এই ডোমেইন থেকে লগইন অনুমোদিত নয়।", "Firebase Console-এর Authentication অংশে Settings খুলে Authorized domains-এ আপনার ডোমেইন যোগ করুন।"],
  "auth/invalid-api-key": ["সাইটের Firebase কনফিগারেশন ভুল।", "NEXT_PUBLIC_FIREBASE_API_KEY ঠিক আছে কি না দেখুন।"],
  "auth/popup-closed-by-user": ["লগইন বাতিল করা হয়েছে।"],
};

export const FALLBACK = "কিছু একটা সমস্যা হয়েছে, আবার চেষ্টা করুন।";

export function explain(error: unknown): Explained {
  const raw = typeof error === "object" && error && "code" in error ? String((error as { code: unknown }).code) : "";
  const code = raw.replace(/^firestore\//, "").replace(/^functions\//, "");
  const hit = TABLE[code] ?? TABLE[raw];
  if (hit) return { code, message: hit[0], hint: hit[1] };
  // Messages written by our own code (for example "ছবিটি অনেক বড়") are already meant for people.
  if (error instanceof Error && /[ঀ-৿]/.test(error.message)) return { code: code || "custom", message: error.message };
  return { code: code || "unknown", message: FALLBACK };
}

/** Shorthand when only the sentence is needed. */
export const errorText = (error: unknown) => explain(error).message;
