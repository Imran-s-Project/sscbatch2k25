"use client";
import { PenLine, ScrollText, Trash2 } from "lucide-react";
import Link from "next/link";
import { deleteDoc, doc } from "firebase/firestore";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Callout } from "@/components/ui/Callout";
import { useConfirm } from "@/components/ui/Confirm";
import { EmptyState, ErrorState } from "@/components/ui/EmptyState";
import { SkeletonList } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";
import { POST_STATUS } from "@/lib/constants";
import { useAuth } from "@/lib/auth-context";
import { listDocs } from "@/lib/db";
import { explain } from "@/lib/errors";
import { dbClient } from "@/lib/firebase";
import { dhaka } from "@/lib/format";
import type { Post } from "@/lib/types";
import { useAsync } from "@/lib/use-async";

/** Everything you have written for the blog, with where each piece stands in review. */
export default function MyPosts() {
  const auth = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const uid = auth.user?.uid ?? "";
  const list = useAsync(() => listDocs<Post>("blogPosts", { where: [["authorId", "==", uid]], orderBy: ["createdAt", "desc"], limit: 100 }), `my-posts:${uid}`, !!uid);
  const posts = list.data ?? [];

  const remove = async (p: Post) => {
    const ok = await confirm({ title: "লেখাটি মুছবেন?", description: `“${p.title}” আর ফেরানো যাবে না।`, confirmLabel: "লেখাটি মুছুন", tone: "danger" });
    if (!ok) return;
    try {
      await deleteDoc(doc(dbClient(), "blogPosts", p.id));
      list.setData((all) => all?.filter((x) => x.id !== p.id));
      toast.success("লেখা মুছে ফেলা হয়েছে");
    } catch (e) {
      toast.error(explain(e).message);
    }
  };

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="h2">আমার লেখা</h1>
          <p className="mt-1 text-muted">খসড়া রাখুন, তৈরি হলে পর্যালোচনার জন্য পাঠান। অ্যাডমিন প্রকাশ করলে ব্লগে আসবে।</p>
        </div>
        {auth.isMember && (
          <Button href="/dashboard/posts/new" icon={PenLine}>
            নতুন লেখা
          </Button>
        )}
      </div>

      {!auth.isMember && (
        <Callout tone="warn" title="অ্যাকাউন্ট যাচাই হলে লেখা জমা দিতে পারবেন">
          অ্যাডমিনের অনুমোদনের পর এখানে লেখা শুরু করা যাবে।
        </Callout>
      )}

      {list.loading ? (
        <SkeletonList rows={3} />
      ) : list.error != null ? (
        <ErrorState error={list.error} onRetry={list.reload} />
      ) : posts.length === 0 ? (
        <EmptyState icon={ScrollText} title="এখনো কোনো লেখা নেই" action={auth.isMember ? <Button href="/dashboard/posts/new" icon={PenLine}>প্রথম লেখাটি শুরু করুন</Button> : undefined}>
          স্কুলের স্মৃতি, কোনো অভিজ্ঞতা কিংবা পরের ধাপের পরামর্শ, যা ইচ্ছা লিখুন।
        </EmptyState>
      ) : (
        <ul className="grid gap-3">
          {posts.map((p) => {
            const s = POST_STATUS[p.status];
            return (
              <li key={p.id} className="card card-pad flex flex-wrap items-center gap-x-4 gap-y-3">
                <div className="min-w-[min(100%,14rem)] flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={s.tone}>{s.label}</Badge>
                    <span className="text-xs text-faint">{dhaka(p.updatedAt ?? p.createdAt)}</span>
                  </div>
                  <h3 className="mt-1.5 text-lg font-bold leading-snug">{p.title}</h3>
                  {p.status === "rejected" && p.reviewNote && <p className="mt-1 text-sm text-bad">সম্পাদকের মন্তব্য: {p.reviewNote}</p>}
                </div>
                <div className="flex flex-wrap gap-2">
                  {p.status === "published" ? (
                    <Link href={`/blog/${p.id}`} className="btn btn-outline btn-sm">
                      লেখাটি দেখুন
                    </Link>
                  ) : (
                    <>
                      <Link href={`/dashboard/posts/${p.id}`} className="btn btn-outline btn-sm">
                        {p.status === "pending" ? "দেখুন ও বদলান" : "সম্পাদনা"}
                      </Link>
                      <Button size="sm" variant="ghost" icon={Trash2} onClick={() => remove(p)}>
                        মুছুন
                      </Button>
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
