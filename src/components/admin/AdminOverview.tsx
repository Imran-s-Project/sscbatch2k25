"use client";
import { CheckCircle2, CircleAlert, ExternalLink, Images, Inbox, PenLine, Users } from "lucide-react";
import { collection, getCountFromServer, getDocs, limit, orderBy, query, where } from "firebase/firestore";
import Link from "next/link";
import type { ReactNode } from "react";
import { Callout } from "@/components/ui/Callout";
import { Skeleton } from "@/components/ui/Skeleton";
import { Stat } from "@/components/ui/Stat";
import { AUDIT_LABELS } from "@/lib/admin";
import { CONSOLE_RULES_URL } from "@/lib/config";
import { useAuth } from "@/lib/auth-context";
import { listDocs } from "@/lib/db";
import { dbClient } from "@/lib/firebase";
import { timeAgo, toBn } from "@/lib/format";
import type { AuditLog } from "@/lib/types";
import { useAsync } from "@/lib/use-async";

/** Counts the documents with `field == value` in a collection, without downloading them. */
function useCount(name: string, field: string, value: string, enabled: boolean) {
  return useAsync(async () => (await getCountFromServer(query(collection(dbClient(), name), where(field, "==", value)))).data().count, `count:${name}:${field}:${value}`, enabled);
}

type Health = { ok: boolean; firestore: { ok: boolean; code?: string }; upload: { configured: boolean }; siteUrlSet: boolean };

type Check = { label: string; ok: boolean; detail: ReactNode };

/** Asks Firestore for a query that needs a composite index. Only the "index missing" error counts as a problem here. */
async function indexesReady(): Promise<boolean> {
  try {
    await getDocs(query(collection(dbClient(), "galleryPhotos"), where("status", "==", "approved"), orderBy("createdAt", "desc"), limit(1)));
    return true;
  } catch (e) {
    return (e as { code?: string })?.code !== "failed-precondition";
  }
}

/** The first admin screen: what is waiting for a decision, whether the site is set up properly, and what happened lately. */
export default function AdminOverview() {
  const auth = useAuth();
  const canMembers = auth.can("members");
  const canGallery = auth.can("gallery");
  const canBlog = auth.can("blog");
  const canMessages = auth.can("messages");
  const canSettings = auth.can("settings");
  const canAudit = auth.can("audit");

  const members = useCount("users", "status", "pending", canMembers);
  const photos = useCount("galleryPhotos", "status", "pending", canGallery);
  const posts = useCount("blogPosts", "status", "pending", canBlog);
  const messages = useCount("supportMessages", "status", "new", canMessages);
  const health = useAsync<Health>(async () => (await fetch("/api/health", { cache: "no-store" })).json(), "health", canSettings);
  const indexes = useAsync(indexesReady, "indexes", canSettings);
  const logs = useAsync(() => listDocs<AuditLog>("adminAuditLogs", { orderBy: ["at", "desc"], limit: 8 }), "recent-audit", canAudit);

  const n = (s: { loading: boolean; data?: number; error: unknown }) => (s.loading ? "…" : s.error ? "—" : toBn(s.data ?? 0));
  const tiles = [
    canMembers && { href: "/admin/members", icon: Users, label: "অনুমোদনের অপেক্ষায় সদস্য", state: members },
    canGallery && { href: "/admin/gallery", icon: Images, label: "পর্যালোচনার অপেক্ষায় ছবি", state: photos },
    canBlog && { href: "/admin/blog", icon: PenLine, label: "পর্যালোচনার অপেক্ষায় লেখা", state: posts },
    canMessages && { href: "/admin/messages", icon: Inbox, label: "নতুন বার্তা", state: messages },
  ].filter(Boolean) as { href: string; icon: typeof Users; label: string; state: { loading: boolean; data?: number; error: unknown } }[];

  const h = health.data;
  const checks: Check[] = [];
  if (canSettings) {
    if (h) {
      checks.push({
        label: "ডাটাবেস ও নিয়ম (Rules)",
        ok: h.firestore.ok,
        detail: h.firestore.ok ? "সাইট ডাটাবেস পড়তে পারছে।" : h.firestore.code === "permission-denied" ? (
          <>
            ডাটাবেস নিয়ম ডিপ্লয় করা নেই, কিংবা বেশি কড়া। <code>firebase deploy --only firestore:rules</code> চালান, অথবা{" "}
            <a className="font-semibold underline" href={CONSOLE_RULES_URL} target="_blank" rel="noopener noreferrer">Console-এ Rules পাতায়</a> <code>firestore.rules</code> ফাইলের লেখা বসান।
          </>
        ) : "সার্ভার থেকে Firestore-এ পৌঁছানো যাচ্ছে না। প্রজেক্ট আইডি ও ডাটাবেস চালু আছে কি না দেখুন।",
      });
      checks.push({
        label: "ছবি আপলোড (ImgBB)",
        ok: h.upload.configured,
        detail: h.upload.configured ? "আপলোডের কী সেট করা আছে।" : <>সার্ভারে <code>IMGBB_API_KEY</code> সেট করা নেই, তাই ছবি আপলোড কাজ করবে না।</>,
      });
      checks.push({
        label: "সাইটের ঠিকানা",
        ok: h.siteUrlSet,
        detail: h.siteUrlSet ? "ঠিকানা সেট করা আছে।" : <><code>NEXT_PUBLIC_SITE_URL</code> সেট করুন, নইলে sitemap ও শেয়ার করা লিংকে ভুল ঠিকানা যেতে পারে।</>,
      });
    }
    if (indexes.data !== undefined) {
      checks.push({
        label: "ডাটাবেস ইনডেক্স",
        ok: indexes.data,
        detail: indexes.data ? "দরকারি ইনডেক্স তৈরি আছে।" : <>কিছু ইনডেক্স তৈরি হয়নি, তাই কিছু তালিকা ধীরে চলবে। <code>firebase deploy --only firestore:indexes</code> চালান।</>,
      });
    }
  }
  const problems = checks.filter((c) => !c.ok).length;

  return (
    <div className="grid gap-8">
      <div>
        <h1 className="h1">সারসংক্ষেপ</h1>
        <p className="lead mt-1">যা এখন আপনার সিদ্ধান্তের অপেক্ষায় আছে।</p>
      </div>

      {tiles.length > 0 && (
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          {tiles.map((t) => (
            <Stat key={t.href} stacked href={t.href} icon={t.icon} label={t.label} value={n(t.state)} tone={(t.state.data ?? 0) > 0 ? "warn" : "brand"} />
          ))}
        </div>
      )}

      {canSettings && (
        <section aria-labelledby="setup">
          <h2 id="setup" className="h2 mb-3">
            সাইট ঠিকমতো সাজানো আছে কি?
          </h2>
          {health.loading || indexes.loading ? (
            <Skeleton className="h-40" />
          ) : (
            <>
              {problems === 0 && checks.length > 0 && (
                <Callout tone="ok" title="সব ঠিক আছে" className="mb-3">
                  ডাটাবেস, ছবি আপলোড আর ইনডেক্স চালু আছে।
                </Callout>
              )}
              <ul className="card divide-y divide-line">
                {checks.map((c) => (
                  <li key={c.label} className="flex gap-3 px-4 py-3.5">
                    {c.ok ? <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-ok" aria-hidden /> : <CircleAlert className="mt-0.5 size-5 shrink-0 text-warn" aria-hidden />}
                    <div className="min-w-0">
                      <p className="font-bold">{c.label}</p>
                      <p className="text-[0.95rem] text-muted [&_code]:rounded [&_code]:bg-surface-2 [&_code]:px-1.5 [&_code]:text-[0.85em]">{c.detail}</p>
                    </div>
                  </li>
                ))}
                {checks.length === 0 && <li className="px-4 py-3.5 text-muted">পরীক্ষার ফল আনা যায়নি। পাতাটি রিলোড করুন।</li>}
              </ul>
            </>
          )}
        </section>
      )}

      {canAudit && (
        <section aria-labelledby="recent">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 id="recent" className="h2">
              সাম্প্রতিক কাজ
            </h2>
            <Link href="/admin/audit" className="inline-flex items-center gap-1 text-sm font-semibold text-brand">
              পুরো লগ <ExternalLink className="size-3.5" aria-hidden />
            </Link>
          </div>
          {logs.loading ? (
            <Skeleton className="h-32" />
          ) : logs.error != null ? (
            <p className="text-muted">লগ আনা যায়নি।</p>
          ) : (logs.data ?? []).length === 0 ? (
            <p className="text-muted">এখনো কোনো কাজ লগ হয়নি।</p>
          ) : (
            <ul className="card divide-y divide-line">
              {logs.data!.map((l) => (
                <li key={l.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 px-4 py-3">
                  <p className="min-w-0">
                    <span className="font-semibold">{AUDIT_LABELS[l.action] ?? l.action}</span>
                    {l.target && <span className="text-muted">: {l.target}</span>}
                  </p>
                  <p className="text-sm text-faint">
                    {l.adminName} {timeAgo(l.at)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
