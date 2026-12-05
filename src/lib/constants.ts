import type { AccountStatus, HomeSettings, Role, Tone, Visibility } from "./types";

export const GROUPS = ["বিজ্ঞান", "ব্যবসায় শিক্ষা", "মানবিক"] as const;

/** Gallery categories. The Firestore rules check the very same strings, so change both together. */
export const CATEGORIES = ["SSC স্মৃতি", "স্কুলজীবন", "বন্ধুরা", "ব্যাচ ইভেন্ট", "রিইউনিয়ন", "অন্যান্য"] as const;

export const DISTRICTS = [
  "ঢাকা", "গাজীপুর", "নারায়ণগঞ্জ", "নরসিংদী", "মানিকগঞ্জ", "মুন্সীগঞ্জ", "কিশোরগঞ্জ", "টাঙ্গাইল", "ফরিদপুর", "গোপালগঞ্জ", "মাদারীপুর", "রাজবাড়ী", "শরীয়তপুর",
  "চট্টগ্রাম", "কক্সবাজার", "কুমিল্লা", "ফেনী", "নোয়াখালী", "লক্ষ্মীপুর", "চাঁদপুর", "ব্রাহ্মণবাড়িয়া", "খাগড়াছড়ি", "রাঙ্গামাটি", "বান্দরবান",
  "রাজশাহী", "নাটোর", "নওগাঁ", "চাঁপাইনবাবগঞ্জ", "পাবনা", "সিরাজগঞ্জ", "বগুড়া", "জয়পুরহাট",
  "খুলনা", "বাগেরহাট", "সাতক্ষীরা", "যশোর", "নড়াইল", "মাগুরা", "ঝিনাইদহ", "কুষ্টিয়া", "চুয়াডাঙ্গা", "মেহেরপুর",
  "বরিশাল", "ঝালকাঠি", "পটুয়াখালী", "পিরোজপুর", "ভোলা", "বরগুনা",
  "সিলেট", "মৌলভীবাজার", "হবিগঞ্জ", "সুনামগঞ্জ",
  "রংপুর", "দিনাজপুর", "কুড়িগ্রাম", "গাইবান্ধা", "লালমনিরহাট", "নীলফামারী", "পঞ্চগড়", "ঠাকুরগাঁও",
  "ময়মনসিংহ", "জামালপুর", "নেত্রকোণা", "শেরপুর",
] as const;

export const VISIBILITY: { value: Visibility; label: string; hint: string }[] = [
  { value: "private", label: "শুধু আমি", hint: "অন্য কেউ আপনার প্রোফাইল দেখতে পাবে না।" },
  { value: "members", label: "যাচাইকৃত সদস্যরা", hint: "অ্যাডমিন-অনুমোদিত সদস্যরা লগইন করে দেখতে পারবে।" },
  { value: "public", label: "সবাই", hint: "যে কেউ সাইটে ও সার্চ ইঞ্জিনে আপনার প্রোফাইল দেখতে পাবে।" },
];

export const ACCOUNT_STATUS: Record<AccountStatus, { label: string; tone: Tone }> = {
  pending: { label: "অনুমোদনের অপেক্ষায়", tone: "warn" },
  verified: { label: "যাচাইকৃত", tone: "ok" },
  rejected: { label: "প্রত্যাখ্যাত", tone: "bad" },
  suspended: { label: "স্থগিত", tone: "bad" },
};

export const PHOTO_STATUS: Record<string, { label: string; tone: Tone }> = {
  pending: { label: "পর্যালোচনায়", tone: "warn" },
  approved: { label: "প্রকাশিত", tone: "ok" },
  rejected: { label: "প্রত্যাখ্যাত", tone: "bad" },
};

export const POST_STATUS: Record<string, { label: string; tone: Tone }> = {
  draft: { label: "খসড়া", tone: "neutral" },
  pending: { label: "পর্যালোচনায়", tone: "warn" },
  published: { label: "প্রকাশিত", tone: "ok" },
  rejected: { label: "প্রত্যাখ্যাত", tone: "bad" },
};

export const ROLE_LABEL: Record<Role | "student", string> = {
  superAdmin: "সুপার অ্যাডমিন",
  admin: "অ্যাডমিন",
  moderator: "মডারেটর",
  editor: "সম্পাদক",
  galleryManager: "গ্যালারি ম্যানেজার",
  student: "শিক্ষার্থী",
};

/** Photos are hosted on ImgBB. The Firestore rules only accept URLs that match this. */
export const IMGBB_URL = /^https:\/\/i\.ibb\.co(\.com)?\//;

export const MAX_UPLOAD_BYTES = 6 * 1024 * 1024;

/** Public navigation, in the order people should meet it. */
export const NAV = [
  { href: "/students", label: "শিক্ষার্থী" },
  { href: "/gallery", label: "গ্যালারি" },
  { href: "/events", label: "ইভেন্ট" },
  { href: "/notices", label: "নোটিশ" },
  { href: "/blog", label: "ব্লগ" },
  { href: "/contact", label: "যোগাযোগ" },
] as const;

/** What the home page says until an admin writes their own words in Settings. */
export const DEFAULT_HOME: HomeSettings = {
  heroTitle: "আমাদের ব্যাচের নিজস্ব ঠিকানা",
  heroText:
    "পুরনো বন্ধুদের খুঁজে নিন, স্মৃতির ছবি দেখুন, ব্যাচের খবর আর ইভেন্টের সাথে থাকুন। নাম লেখান, অ্যাডমিন যাচাই করলেই আপনার পরিচয় ব্যাচের তালিকায় উঠে যাবে।",
};
