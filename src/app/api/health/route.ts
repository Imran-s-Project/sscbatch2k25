import { NextResponse } from "next/server";
import { firebaseConfig } from "@/lib/config";
import { FirestoreRestError, getDocument } from "@/lib/firestore-rest";

/**
 * A quick self-check for the site owner (the admin overview shows it). It reveals only yes/no answers and error kinds,
 * never keys or addresses.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const started = Date.now();
  let firestore: { ok: boolean; code?: string };
  try {
    await getDocument("siteSettings/stats", 0);
    firestore = { ok: true };
  } catch (e) {
    firestore = { ok: false, code: e instanceof FirestoreRestError ? e.code : "unreachable" };
  }
  return NextResponse.json(
    {
      ok: firestore.ok,
      projectId: firebaseConfig.projectId,
      firestore: { ...firestore, ms: Date.now() - started },
      upload: { configured: Boolean(process.env.IMGBB_API_KEY?.trim()) },
      siteUrlSet: Boolean(process.env.NEXT_PUBLIC_SITE_URL?.trim()),
    },
    { headers: { "cache-control": "no-store" } },
  );
}
