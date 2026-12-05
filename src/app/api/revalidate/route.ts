import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { bearer, createLimiter, verifyIdToken } from "@/lib/verify-token";
import { allowedPaths } from "../_lib/paths";

/**
 * After a signed-in person changes something visitors can see (a photo is approved, a notice is posted…) the browser
 * asks for the affected pages to be rebuilt right away instead of waiting for the cache to expire.
 * Refreshing is harmless — the pages only re-read Firestore, whose rules decide what is public — so any signed-in
 * person may ask, with a short allow-list of pages and a rate limit.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const perUser = createLimiter(60, 10 * 60_000);

export async function POST(req: Request) {
  const caller = await verifyIdToken(bearer(req));
  if (!caller) return NextResponse.json({ ok: false }, { status: 401 });
  if (!perUser(caller.uid)) return NextResponse.json({ ok: false }, { status: 429 });

  const body: unknown = await req.json().catch(() => null);
  const paths = allowedPaths((body as { paths?: unknown } | null)?.paths);
  for (const p of paths) revalidatePath(p);
  return NextResponse.json({ ok: true, refreshed: paths }, { headers: { "cache-control": "no-store" } });
}
