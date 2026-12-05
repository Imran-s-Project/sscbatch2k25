"use client";
import { Save, Send, Trash2 } from "lucide-react";
import { addDoc, collection, deleteDoc, doc, getDoc, serverTimestamp, updateDoc } from "firebase/firestore";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import BodyBox from "@/components/blog/BodyBox";
import { Button } from "@/components/ui/Button";
import { Callout } from "@/components/ui/Callout";
import { useConfirm } from "@/components/ui/Confirm";
import { EmptyState, ErrorState } from "@/components/ui/EmptyState";
import { Field, Input } from "@/components/ui/Field";
import { Skeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";
import { useAuth } from "@/lib/auth-context";
import { plain } from "@/lib/db";
import { explain } from "@/lib/errors";
import { dbClient } from "@/lib/firebase";
import type { Post } from "@/lib/types";
import { useAsync } from "@/lib/use-async";
import { validatePost, type Errors, type PostInput } from "@/lib/validators";

/**
 * Write a blog post: a text box with a small formatting toolbar, a preview that renders exactly what readers will see,
 * and two ways to save: as a draft, or sent for review. Published posts are read-only here (the security rules agree).
 */
export default function PostEditor({ id }: { id?: string }) {
  const auth = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const router = useRouter();
  const uid = auth.user?.uid ?? "";

  const existing = useAsync<Post | null>(
    async () => {
      const snap = await getDoc(doc(dbClient(), "blogPosts", id!));
      const post = snap.exists() ? plain<Post>(snap) : null;
      return post && post.authorId === uid ? post : null;
    },
    `post:${id}:${uid}`,
    !!id && !!uid,
  );

  const [title, setTitle] = useState<string | null>(null);
  const [body, setBody] = useState<string | null>(null);
  const [errors, setErrors] = useState<Errors<keyof PostInput>>({});
  const [busy, setBusy] = useState<"draft" | "pending" | null>(null);

  const t = title ?? existing.data?.title ?? "";
  const b = body ?? existing.data?.body ?? "";
  const dirty = title !== null || body !== null;
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const save = async (status: "draft" | "pending") => {
    if (busy || !auth.user) return;
    const checked = validatePost({ title: t, body: b });
    setErrors(checked.errors);
    if (!checked.ok) return;
    setBusy(status);
    try {
      const db = dbClient();
      if (id) {
        await updateDoc(doc(db, "blogPosts", id), { ...checked.value, status, updatedAt: serverTimestamp() });
      } else {
        const ref = await addDoc(collection(db, "blogPosts"), {
          ...checked.value,
          authorId: uid,
          authorName: auth.profile?.name ?? "",
          status,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        id = ref.id;
      }
      setTitle(null);
      setBody(null);
      toast.success(status === "pending" ? "পর্যালোচনার জন্য পাঠানো হয়েছে" : "খসড়া সংরক্ষণ হয়েছে");
      router.replace(status === "pending" ? "/dashboard/posts" : `/dashboard/posts/${id}`);
    } catch (e) {
      toast.error(explain(e).message);
    } finally {
      setBusy(null);
    }
  };

  const remove = async () => {
    if (!id || !(await confirm({ title: "লেখাটি মুছবেন?", description: "এটি আর ফেরানো যাবে না।", confirmLabel: "লেখাটি মুছুন", tone: "danger" }))) return;
    try {
      await deleteDoc(doc(dbClient(), "blogPosts", id));
      setTitle(null);
      setBody(null);
      toast.success("লেখা মুছে ফেলা হয়েছে");
      router.replace("/dashboard/posts");
    } catch (e) {
      toast.error(explain(e).message);
    }
  };

  // Every state of this page, even the blocked ones, starts with the page title.
  const heading = <h1 className="h2">{id ? "লেখা সম্পাদনা" : "নতুন লেখা"}</h1>;

  if (!auth.isMember) {
    return (
      <div className="grid gap-4">
        {heading}
        <Callout tone="warn" title="অ্যাকাউন্ট যাচাই হলে লেখা জমা দিতে পারবেন">
          অ্যাডমিনের অনুমোদনের পর এখানে লেখা শুরু করা যাবে।
        </Callout>
      </div>
    );
  }
  if (id && existing.loading) return <Skeleton className="h-96" />;
  if (id && existing.error != null) return <ErrorState error={existing.error} onRetry={existing.reload} />;
  if (id && !existing.data) {
    return (
      <div className="grid gap-4">
        {heading}
        <EmptyState title="লেখাটি পাওয়া যায়নি" action={<Button href="/dashboard/posts" variant="outline">আমার লেখায় ফিরুন</Button>}>
          লেখাটি মুছে গেছে, অথবা এটি আপনার নয়।
        </EmptyState>
      </div>
    );
  }
  if (existing.data?.status === "published") {
    return (
      <div className="grid gap-4">
        {heading}
        <Callout tone="ok" title="এই লেখাটি প্রকাশিত হয়েছে" action={<Link href={`/blog/${existing.data.id}`} className="btn btn-outline btn-sm">লেখাটি দেখুন</Link>}>
          প্রকাশিত লেখা এখান থেকে বদলানো যায় না। কিছু বদলাতে চাইলে অ্যাডমিনকে জানান।
        </Callout>
      </div>
    );
  }

  return (
    <div className="grid gap-5">
      <div>
        {heading}
        <p className="mt-1 text-muted">পর্যালোচনার জন্য পাঠালে অ্যাডমিন পড়ে দেখবেন। প্রকাশের আগে বদলাতে চাইলে আবার খুলে সম্পাদনা করতে পারবেন।</p>
      </div>

      {existing.data?.status === "rejected" && (
        <Callout tone="bad" title="অ্যাডমিন লেখাটি ফেরত পাঠিয়েছেন">
          {existing.data.reviewNote || "প্রয়োজনীয় বদলগুলো করে আবার পাঠান।"}
        </Callout>
      )}
      {existing.data?.status === "pending" && (
        <Callout tone="info" title="লেখাটি এখন পর্যালোচনায় আছে">
          এখন বদলালে এবং আবার পাঠালে নতুন সংস্করণটিই অ্যাডমিন দেখবেন।
        </Callout>
      )}

      <div className="card card-pad grid gap-5">
        <Field label="শিরোনাম" error={errors.title} required>
          <Input value={t} maxLength={140} onChange={(e) => { setTitle(e.target.value); if (errors.title) setErrors((x) => ({ ...x, title: undefined })); }} invalid={!!errors.title} />
        </Field>

        <BodyBox value={b} error={errors.body} onChange={(v) => { setBody(v); if (errors.body) setErrors((x) => ({ ...x, body: undefined })); }} />
      </div>

      <div className="sticky-actions flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface px-4 py-3 shadow-float">
        <div>
          {id && (
            <Button variant="ghost" icon={Trash2} onClick={remove} disabled={!!busy}>
              মুছুন
            </Button>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" icon={Save} loading={busy === "draft"} disabled={!!busy && busy !== "draft"} onClick={() => save("draft")}>
            খসড়া রাখুন
          </Button>
          <Button icon={Send} loading={busy === "pending"} disabled={!!busy && busy !== "pending"} onClick={() => save("pending")}>
            পর্যালোচনার জন্য পাঠান
          </Button>
        </div>
      </div>
    </div>
  );
}
