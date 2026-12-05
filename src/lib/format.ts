const BN_DIGITS = "০১২৩৪৫৬৭৮৯";

type DateLike = Date | string | number | null | undefined;

/** Turns anything date-like into a Date, or null when it is missing or invalid. */
export function toDate(v: DateLike): Date | null {
  if (v === null || v === undefined || v === "") return null;
  const d = v instanceof Date ? v : new Date(v);
  return Number.isNaN(+d) ? null : d;
}

/** 12 → ১২ (Bengali digits). */
export const toBn = (n: number | string) => String(n).replace(/\d/g, (d) => BN_DIGITS[Number(d)]);

/** ১২ → 12 (ASCII digits). */
export const fromBn = (s: string) => s.replace(/[০-৯]/g, (d) => String(BN_DIGITS.indexOf(d)));

/** Serial number shown in lists: 3 → ০৩. */
export const sl = (n: number, width = 2) => toBn(String(n).padStart(width, "0"));

/** 1234567 → ১২,৩৪,৫৬৭ */
export const num = (n: number) => new Intl.NumberFormat("bn-BD").format(n);

const DATE: Intl.DateTimeFormatOptions = { timeZone: "Asia/Dhaka", day: "numeric", month: "long", year: "numeric" };

/** Where each part of the day starts (24-hour clock). Anything before 4 o'clock is still the night before. */
const PERIODS: [number, string][] = [[4, "ভোর"], [6, "সকাল"], [12, "দুপুর"], [15, "বিকাল"], [18, "সন্ধ্যা"], [20, "রাত"]];

/**
 * The time of day in Bangladesh, the way people say it: "সকাল ১০টা", "সন্ধ্যা ৬:৩০", "রাত ১১:১৫".
 * Written out here (not left to Intl) because the browser's Bengali clock prints Latin "AM" and "PM".
 */
export function clock(v: DateLike): string {
  const d = toDate(v);
  if (!d) return "";
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Dhaka", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(d);
  const hour = Number(parts.find((p) => p.type === "hour")?.value) % 24;
  const minute = Number(parts.find((p) => p.type === "minute")?.value);
  const period = [...PERIODS].reverse().find(([from]) => hour >= from)?.[1] ?? "রাত";
  return `${period} ${toBn(hour % 12 || 12)}${minute === 0 ? "টা" : `:${toBn(String(minute).padStart(2, "0"))}`}`;
}

/** Formats a date in Bangladesh time, in Bengali: "৩ ডিসেম্বর, ২০২৬" or, with the time, "৩ ডিসেম্বর, ২০২৬, রাত ২:৩০". */
export function dhaka(v: DateLike, withTime = false): string {
  const d = toDate(v);
  if (!d) return "";
  const date = d.toLocaleDateString("bn-BD", DATE);
  return withTime ? `${date}, ${clock(d)}` : date;
}

export function dayParts(v: DateLike) {
  const d = toDate(v);
  const f = (o: Intl.DateTimeFormatOptions) => (d ? new Intl.DateTimeFormat("bn-BD", { timeZone: "Asia/Dhaka", ...o }).format(d) : "");
  return { day: f({ day: "numeric" }), month: f({ month: "long" }), weekday: f({ weekday: "long" }), time: clock(d), year: f({ year: "numeric" }) };
}

/** "৫ মিনিট আগে", "গতকাল", or the date for anything older than a month. */
export function timeAgo(v: DateLike, now = Date.now()): string {
  const d = toDate(v);
  if (!d) return "";
  const s = Math.round((now - +d) / 1000);
  if (s < 45) return "এইমাত্র";
  if (s < 3600) return `${toBn(Math.round(s / 60))} মিনিট আগে`;
  if (s < 86400) return `${toBn(Math.round(s / 3600))} ঘণ্টা আগে`;
  if (s < 172800) return "গতকাল";
  if (s < 2592000) return `${toBn(Math.round(s / 86400))} দিন আগে`;
  return dhaka(d);
}

/** First visible letter of a name, used for avatars. */
export const initial = (name?: string) => [...(name?.trim() || "?")][0];

/** A short plain-text summary of a longer text. */
export function summary(text: string | undefined, max = 160): string {
  const t = (text ?? "").replace(/[#>*_`[\]()-]+/g, " ").replace(/\s+/g, " ").trim();
  return t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t;
}

/** A stable number from a string, used to pick an avatar colour for a name. */
export function hash(s: string): number {
  let h = 0;
  for (const c of s) h = (h * 31 + c.codePointAt(0)!) >>> 0;
  return h;
}

/** Numeric value of a roll such as "১২" or "07", for sorting. Rolls without digits sort last. */
export function rollValue(roll?: string): number {
  const m = fromBn(roll ?? "").match(/\d+/);
  return m ? Number(m[0]) : Number.POSITIVE_INFINITY;
}
