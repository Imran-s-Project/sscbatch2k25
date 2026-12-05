"use client";
import { BookOpen, Check, ExternalLink, EyeOff, FileText, Pencil, Plus, Save, Send, Trash2, X } from "lucide-react";
import { addDoc, collection, deleteDoc, doc, serverTimestamp, updateDoc } from "firebase/firestore";
import { useMemo, useState } from "react";
import BodyBox from "@/components/blog/BodyBox";
import Byline from "@/components/blog/Byline";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { useConfirm } from "@/components/ui/Confirm";
import { EmptyState, ErrorState } from "@/components/ui/EmptyState";
import { Field, Input } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import Prose from "@/components/ui/Prose";
import { SkeletonList } from "@/components/ui/Skeleton";
import { Tabs } from "@/components/ui/Tabs";
import { useToast } from "@/components/ui/Toast";
import { myUid } from "@/lib/admin";
import { useAuth } from "@/lib/auth-context";
import { POST_STATUS } from "@/lib/constants";
import { listDocs, logAudit, refreshPublic } from "@/lib/db";
import { explain } from "@/lib/errors";
import { dbClient } from "@/lib/firebase";
import type { Post } from "@/lib/types";
import { useAsync } from "@/lib/use-async";
import { validatePost, type Errors, type PostInput } from "@/lib/validators";
import ReasonModal from "./ReasonModal";
import RequirePerm from "./RequirePerm";

type Status = Post["status"];

const EMPTY: PostInput = { title: "", body: "" };

function BlogManager() {
  const auth = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const me = auth.user?.uid ?? "";

  const [tab, setTab] = useState<Status>("pending");
  const [reading, setReading] = useState<Post | null>(null);
  const [asking, setAsking] = useState<Post | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  // the writing window: `open` shows it, `post` is the post being edited (null for a new one)
  const [writer, setWriter] = useState<{ open: boolean; post: Post | null }>({ open: false, post: null });
  const [form, setForm] = useState<PostInput>(EMPTY);
  const [errors, setErrors] = useState<Errors<keyof PostInput>>({});

  const data = useAsync(() => listDocs<Post>("blogPosts", { orderBy: ["createdAt", "desc"], limit: 300 }), "admin-posts");
  // A member's unsent draft is their private working copy; only the staff member's own drafts are listed.
  const all = useMemo(() => (data.data ?? []).filter((p) => p.status !== "draft" || p.authorId === me), [data.data, me]);
  const counts = useMemo(() => {
    const c: Record<Status, number> = { pending: 0, published: 0, rejected: 0, draft: 0 };
    for (const p of all) c[p.status]++;
    return c;
  }, [all]);
  const list = useMemo(() => all.filter((p) => p.status === tab), [all, tab]);

  const patch = (id: string, change: Partial<Post>) => data.setData((x) => x?.map((p) => (p.id === id ? { ...p, ...change } : p)));
  const done = (message: string) => toast.success(message);
  const fail = (e: unknown) => toast.error(explain(e).message);
  const refresh = (id: string) => void refreshPublic("/blog", `/blog/${id}`, "/");

  const publish = async (p: Post): Promise<boolean> => {
    if (busy) return false;
    setBusy(p.id);
    try {
      await updateDoc(doc(dbClient(), "blogPosts", p.id), { status: "published", publishedAt: serverTimestamp(), updatedAt: serverTimestamp(), reviewNote: "" });
      const now = new Date().toISOString();
      patch(p.id, { status: "published", publishedAt: now, updatedAt: now, reviewNote: "" });
      done("লেখা প্রকাশিত হয়েছে");
      await logAudit("post-publish", p.title);
      refresh(p.id);
      return true;
    } catch (e) {
      fail(e);
      return false;
    } finally {
      setBusy(null);
    }
  };

  const sendBack = async (p: Post, reason: string) => {
    setBusy(p.id);
    try {
      await updateDoc(doc(dbClient(), "blogPosts", p.id), { status: "rejected", reviewNote: reason, updatedAt: serverTimestamp() });
      patch(p.id, { status: "rejected", reviewNote: reason, updatedAt: new Date().toISOString() });
      done("লেখা ফেরত পাঠানো হয়েছে");
      await logAudit("post-reject", p.title);
      setAsking(null);
      setReading(null);
    } catch (e) {
      fail(e);
    } finally {
      setBusy(null);
    }
  };

  const unpublish = async (p: Post) => {
    if (busy) return;
    if (!(await confirm({ title: "প্রকাশ বন্ধ করবেন?", description: "লেখাটি সাইট থেকে সরে যাবে এবং লেখকের কাছে খসড়া হিসেবে ফিরে যাবে। লেখক চাইলে বদলে আবার পাঠাতে পারবেন।", confirmLabel: "প্রকাশ বন্ধ করুন" }))) return;
    setBusy(p.id);
    try {
      await updateDoc(doc(dbClient(), "blogPosts", p.id), { status: "draft", updatedAt: serverTimestamp() });
      patch(p.id, { status: "draft", updatedAt: new Date().toISOString() });
      done("প্রকাশ বন্ধ করা হয়েছে");
      await logAudit("post-unpublish", p.title);
      refresh(p.id);
    } catch (e) {
      fail(e);
    } finally {
      setBusy(null);
    }
  };

  const remove = async (p: Post) => {
    if (busy) return;
    if (!(await confirm({ title: "লেখাটি মুছবেন?", description: `“${p.title}” আর ফেরানো যাবে না।`, confirmLabel: "লেখাটি মুছুন", tone: "danger" }))) return;
    setBusy(p.id);
    try {
      await deleteDoc(doc(dbClient(), "blogPosts", p.id));
      data.setData((x) => x?.filter((y) => y.id !== p.id));
      setReading(null);
      done("লেখা মুছে ফেলা হয়েছে");
      await logAudit("post-delete", p.title);
      refresh(p.id);
    } catch (e) {
      fail(e);
    } finally {
      setBusy(null);
    }
  };

  const openWriter = (post: Post | null) => {
    setForm(post ? { title: post.title, body: post.body } : EMPTY);
    setErrors({});
    setReading(null);
    setWriter({ open: true, post });
  };
  const closeWriter = () => setWriter((w) => ({ ...w, open: false }));

  const save = async (status: Status) => {
    if (busy) return;
    const checked = validatePost(form);
    setErrors(checked.errors);
    if (!checked.ok) return;
    const existing = writer.post;
    setBusy("write");
    try {
      const db = dbClient();
      const now = new Date().toISOString();
      const publishing = status === "published" && existing?.status !== "published";
      let id = existing?.id ?? "";
      if (existing) {
        await updateDoc(doc(db, "blogPosts", existing.id), {
          ...checked.value,
          status,
          updatedAt: serverTimestamp(),
          ...(publishing ? { publishedAt: serverTimestamp(), reviewNote: "" } : {}),
        });
        patch(existing.id, { ...checked.value, status, updatedAt: now, ...(publishing ? { publishedAt: now, reviewNote: "" } : {}) });
      } else {
        // Public bylines show a name, never an email address.
        const authorName = (auth.profile?.name || auth.user?.displayName || "সম্পাদনা পরিষদ").slice(0, 80);
        const ref = await addDoc(collection(db, "blogPosts"), {
          ...checked.value,
          authorId: myUid(),
          authorName,
          status,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
          ...(status === "published" ? { publishedAt: serverTimestamp() } : {}),
        });
        id = ref.id;
        data.setData((x) => [{ id, ...checked.value, authorId: myUid(), authorName, status, createdAt: now, updatedAt: now, ...(status === "published" ? { publishedAt: now } : {}) }, ...(x ?? [])]);
      }
      setTab(status);
      closeWriter();
      done(status === "published" ? "লেখা প্রকাশিত হয়েছে" : "লেখা সংরক্ষণ হয়েছে");
      await logAudit(publishing ? "post-publish" : "post-save", checked.value.title);
      if (status === "published") refresh(id);
    } catch (e) {
      fail(e);
    } finally {
      setBusy(null);
    }
  };

  const editing = writer.post;
  const actions = (p: Post) => {
    const b = busy === p.id;
    return (
      <>
        {p.status !== "published" && (
          <Button size="sm" icon={Check} loading={b} disabled={!!busy && !b} onClick={() => publish(p)}>
            প্রকাশ
          </Button>
        )}
        {p.status === "pending" && (
          <Button size="sm" variant="outline" icon={X} disabled={!!busy} onClick={() => setAsking(p)}>
            ফেরত পাঠান
          </Button>
        )}
        {p.status === "published" && (
          <Button size="sm" variant="outline" icon={EyeOff} disabled={!!busy} onClick={() => unpublish(p)}>
            প্রকাশ বন্ধ
          </Button>
        )}
        <Button size="sm" variant="ghost" icon={Pencil} disabled={!!busy} onClick={() => openWriter(p)}>
          সম্পাদনা
        </Button>
        <Button size="sm" variant="ghost" icon={Trash2} disabled={!!busy} onClick={() => remove(p)}>
          মুছুন
        </Button>
      </>
    );
  };

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="h1">ব্লগ</h1>
          <p className="lead mt-1">সদস্যদের পাঠানো লেখা পড়ে প্রকাশ করুন, অথবা নিজে লিখুন।</p>
        </div>
        <Button icon={Plus} onClick={() => openWriter(null)}>
          নতুন লেখা
        </Button>
      </div>

      <Tabs
        label="লেখার অবস্থা"
        value={tab}
        onChange={setTab}
        items={[
          { value: "pending", label: "পর্যালোচনায়", count: counts.pending },
          { value: "published", label: "প্রকাশিত", count: counts.published },
          { value: "rejected", label: "ফেরত", count: counts.rejected },
          { value: "draft", label: "আমার খসড়া", count: counts.draft },
        ]}
      />

      {data.loading ? (
        <SkeletonList rows={3} rowClassName="h-32" />
      ) : data.error != null ? (
        <ErrorState hint error={data.error} onRetry={data.reload} />
      ) : list.length === 0 ? (
        <EmptyState icon={FileText} title={tab === "pending" ? "পর্যালোচনার অপেক্ষায় কোনো লেখা নেই" : "এই তালিকা ফাঁকা"}>
          {tab === "pending" ? "সদস্যরা লেখা পাঠালে এখানে দেখা যাবে।" : tab === "draft" ? "আপনার নিজের অসম্পূর্ণ লেখা এখানে থাকে।" : "এই অবস্থায় এখন কোনো লেখা নেই।"}
        </EmptyState>
      ) : (
        <ul className="grid gap-3">
          {list.map((p) => (
            <li key={p.id} className="card grid gap-3 p-4">
              <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
                <div className="min-w-0 flex-1">
                  <button type="button" onClick={() => setReading(p)} className="text-left">
                    <h3 className="text-lg font-bold leading-snug hover:text-brand">{p.title}</h3>
                  </button>
                  <Byline author={p.authorName} date={p.publishedAt ?? p.updatedAt ?? p.createdAt} body={p.body} className="mt-1" />
                </div>
                <Badge tone={POST_STATUS[p.status].tone}>{POST_STATUS[p.status].label}</Badge>
              </div>
              {p.excerpt && <p className="line-clamp-2 text-muted">{p.excerpt}</p>}
              {p.status === "rejected" && p.reviewNote && <p className="text-sm text-bad">ফেরত পাঠানোর কারণ: {p.reviewNote}</p>}
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="outline" icon={BookOpen} onClick={() => setReading(p)}>
                  পড়ুন
                </Button>
                {actions(p)}
                {p.status === "published" && (
                  <Button size="sm" variant="ghost" icon={ExternalLink} href={`/blog/${p.id}`}>
                    সাইটে দেখুন
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      <Modal
        open={!!reading}
        wide
        onClose={() => setReading(null)}
        title={reading?.title ?? ""}
        footer={
          reading && (
            <>
              <Button variant="ghost" onClick={() => setReading(null)}>
                বন্ধ করুন
              </Button>
              <div className="flex-1" />
              {reading.status === "pending" && (
                <Button variant="outline" icon={X} disabled={!!busy} onClick={() => setAsking(reading)}>
                  ফেরত পাঠান
                </Button>
              )}
              <Button variant="outline" icon={Pencil} disabled={!!busy} onClick={() => openWriter(reading)}>
                সম্পাদনা
              </Button>
              {reading.status !== "published" && (
                <Button
                  icon={Check}
                  loading={busy === reading.id}
                  disabled={!!busy && busy !== reading.id}
                  onClick={async () => {
                    if (await publish(reading)) setReading(null);
                  }}
                >
                  প্রকাশ করুন
                </Button>
              )}
            </>
          )
        }
      >
        {reading && (
          <div className="grid gap-4">
            <Byline author={reading.authorName} date={reading.publishedAt ?? reading.updatedAt ?? reading.createdAt} body={reading.body} />
            <Prose text={reading.body} />
          </div>
        )}
      </Modal>

      <ReasonModal
        open={!!asking}
        required
        busy={!!asking && busy === asking.id}
        title="লেখাটি ফেরত পাঠাবেন?"
        description="লেখক নিজের ড্যাশবোর্ডে এই কারণটি দেখতে পাবেন এবং বদলে আবার পাঠাতে পারবেন।"
        confirmLabel="ফেরত পাঠান"
        onClose={() => setAsking(null)}
        onConfirm={(reason) => asking && sendBack(asking, reason)}
      />

      <Modal
        open={writer.open}
        wide
        dismissible={busy !== "write"}
        onClose={closeWriter}
        title={editing ? "লেখা সম্পাদনা" : "নতুন লেখা"}
        footer={
          <>
            <Button variant="ghost" disabled={busy === "write"} onClick={closeWriter}>
              বাতিল
            </Button>
            <div className="flex-1" />
            {editing?.status === "published" ? (
              <Button icon={Save} loading={busy === "write"} onClick={() => save("published")}>
                সংরক্ষণ করুন
              </Button>
            ) : (
              <>
                <Button variant="outline" icon={Save} disabled={busy === "write"} onClick={() => save(editing?.status ?? "draft")}>
                  {editing ? "সংরক্ষণ করুন" : "খসড়া রাখুন"}
                </Button>
                <Button icon={Send} loading={busy === "write"} onClick={() => save("published")}>
                  প্রকাশ করুন
                </Button>
              </>
            )}
          </>
        }
      >
        <div className="grid gap-5">
          {editing && editing.authorId !== me && editing.authorName && <p className="rounded-2xl bg-surface-2 px-4 py-2.5 text-sm text-muted">লেখক {editing.authorName}। বদল করলেও লেখকের নামে থাকবে।</p>}
          <Field label="শিরোনাম" error={errors.title} required>
            <Input value={form.title} maxLength={140} invalid={!!errors.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} />
          </Field>
          <BodyBox value={form.body} error={errors.body} onChange={(v) => setForm((f) => ({ ...f, body: v }))} />
        </div>
      </Modal>
    </div>
  );
}

export default function BlogAdmin() {
  return (
    <RequirePerm perm="blog">
      <BlogManager />
    </RequirePerm>
  );
}
