import { NextResponse } from "next/server";
import { IMGBB_URL, MAX_UPLOAD_BYTES } from "@/lib/constants";
import { bearer, createLimiter, verifyIdToken } from "@/lib/verify-token";
import { pickHostedUrls, sniffImage } from "../_lib/images";

/**
 * Photo upload. The browser sends one already-shrunk image with the person's Firebase login token;
 * this route checks the token and the file, passes the file to ImgBB with the secret key (which never leaves the server)
 * and returns the hosted links. Nothing is stored here.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const perUser = createLimiter(15, 10 * 60_000);
const perAddress = createLimiter(60, 10 * 60_000);

const reply = (status: number, error: string, code: string) => NextResponse.json({ error, code }, { status, headers: { "cache-control": "no-store" } });

export async function POST(req: Request) {
  const caller = await verifyIdToken(bearer(req));
  if (!caller) return reply(401, "আগে লগইন করুন।", "unauthenticated");

  const address = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (!perUser(caller.uid) || !perAddress(address)) return reply(429, "অল্প সময়ে অনেক ছবি পাঠানো হয়েছে। কয়েক মিনিট পরে আবার চেষ্টা করুন।", "rate-limited");

  const key = process.env.IMGBB_API_KEY?.trim();
  if (!key) return reply(503, "ছবি আপলোড এখনো চালু করা হয়নি। সাইটের মালিককে জানান।", "not-configured");

  const declared = Number(req.headers.get("content-length") ?? 0);
  if (declared > MAX_UPLOAD_BYTES + 64 * 1024) return reply(413, "ছবিটি অনেক বড়। ছোট একটি ছবি দিন।", "too-large");

  let file: FormDataEntryValue | null;
  try {
    file = (await req.formData()).get("file");
  } catch {
    return reply(400, "ছবি পড়া যায়নি। আবার চেষ্টা করুন।", "bad-request");
  }
  if (!file || typeof file === "string") return reply(400, "কোনো ছবি পাওয়া যায়নি।", "no-file");
  if (file.size === 0) return reply(400, "ছবিটি খালি।", "empty");
  if (file.size > MAX_UPLOAD_BYTES) return reply(413, "ছবিটি অনেক বড়। ছোট একটি ছবি দিন।", "too-large");

  const bytes = new Uint8Array(await file.arrayBuffer());
  const info = sniffImage(bytes);
  if (!info) return reply(415, "শুধু JPG, PNG বা WebP ছবি দেওয়া যাবে।", "unsupported");

  const body = new FormData();
  body.append("image", new Blob([bytes], { type: `image/${info.type}` }), `photo.${info.type === "jpeg" ? "jpg" : info.type}`);

  let res: Response;
  try {
    res = await fetch(`https://api.imgbb.com/1/upload?key=${encodeURIComponent(key)}`, { method: "POST", body, signal: AbortSignal.timeout(25_000) });
  } catch {
    return reply(502, "ছবি রাখার সেবায় পৌঁছানো যায়নি। কিছুক্ষণ পরে আবার চেষ্টা করুন।", "host-unreachable");
  }

  const json: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const bad = res.status === 400 || res.status === 403;
    return reply(bad ? 503 : 502, bad ? "ছবি আপলোড ঠিকমতো সাজানো নেই। সাইটের মালিককে জানান।" : "ছবি রাখার সেবা এখন ব্যস্ত। কিছুক্ষণ পরে আবার চেষ্টা করুন।", bad ? "host-rejected" : "host-error");
  }

  const hosted = pickHostedUrls(json, IMGBB_URL);
  if (!hosted) return reply(502, "ছবি আপলোড সম্পূর্ণ হয়নি। আবার চেষ্টা করুন।", "host-bad-answer");

  return NextResponse.json({ ...hosted, w: info.w, h: info.h }, { headers: { "cache-control": "no-store" } });
}
