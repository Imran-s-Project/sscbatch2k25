"use client";
import { Megaphone, Pencil, Pin, PinOff, Plus, Trash2 } from "lucide-react";
import { Timestamp, addDoc, collection, deleteDoc, doc, serverTimestamp, updateDoc } from "firebase/firestore";
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { useConfirm } from "@/components/ui/Confirm";
import { EmptyState, ErrorState } from "@/components/ui/EmptyState";
import { Field, Input, Textarea } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { SkeletonList } from "@/components/ui/Skeleton";
import { Tabs } from "@/components/ui/Tabs";
import { useToast } from "@/components/ui/Toast";
import { myUid } from "@/lib/admin";
import { listDocs, logAudit, refreshPublic } from "@/lib/db";
import { explain } from "@/lib/errors";
import { dbClient } from "@/lib/firebase";
import { dhaka, toBn } from "@/lib/format";
import type { Notice } from "@/lib/types";
import { useAsync } from "@/lib/use-async";
import { parseLocalInput, toLocalInput, validateNotice, type Errors, type NoticeInput } from "@/lib/validators";
import RequirePerm from "./RequirePerm";

type Tab = "active" | "expired";
type Form = { title: string; body: string; pinned: boolean; expiresAt: string };
type FormErrors = Errors<keyof NoticeInput | "expiresAt">;

const BLANK: Form = { title: "", body: "", pinned: false, expiresAt: "" };

function Notices() {
  const toast = useToast();
  const confirm = useConfirm();
  const [tab, setTab] = useState<Tab>("active");
  const [busy, setBusy] = useState<string | null>(null);
  const [editor, setEditor] = useState<{ open: boolean; notice: Notice | null }>({ open: false, notice: null });
  const [form, setForm] = useState<Form>(BLANK);
  const [errors, setErrors] = useState<FormErrors>({});

  const data = useAsync(() => listDocs<Notice>("announcements", { orderBy: ["publishedAt", "desc"], limit: 200 }), "admin-notices");
  const now = Date.now();
  const { active, expired } = useMemo(() => {
    const all = data.data ?? [];
    const gone = (n: Notice) => !!n.expiresAt && +new Date(n.expiresAt) < now;
    return {
      active: all.filter((n) => !gone(n)).sort((a, b) => Number(b.pinned) - Number(a.pinned) || +new Date(b.publishedAt ?? 0) - +new Date(a.publishedAt ?? 0)),
      expired: all.filter(gone),
    };
    // `now` is read once per render on purpose: the split only needs to be right to the minute.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.data]);
  const list = tab === "active" ? active : expired;

  const patch = (id: string, change: Partial<Notice>) => data.setData((x) => x?.map((n) => (n.id === id ? { ...n, ...change } : n)));
  const fail = (e: unknown) => toast.error(explain(e).message);
  const refresh = () => void refreshPublic("/notices", "/");

  const openEditor = (notice: Notice | null) => {
    setForm(notice ? { title: notice.title, body: notice.body ?? "", pinned: notice.pinned, expiresAt: notice.expiresAt ? toLocalInput(new Date(notice.expiresAt)) : "" } : BLANK);
    setErrors({});
    setEditor({ open: true, notice });
  };
  const closeEditor = () => setEditor((s) => ({ ...s, open: false }));

  const save = async () => {
    if (busy) return;
    const checked = validateNotice(form);
    const problems: FormErrors = { ...checked.errors };
    const existing = editor.notice;
    const expiry = form.expiresAt ? parseLocalInput(form.expiresAt) : null;
    const unchanged = !!existing?.expiresAt && !!expiry && +expiry === +new Date(existing.expiresAt);
    if (form.expiresAt && !expiry) problems.expiresAt = "মেয়াদ শেষের তারিখ ও সময় সঠিকভাবে দিন।";
    else if (expiry && !unchanged && +expiry <= Date.now()) problems.expiresAt = "মেয়াদ শেষের সময় এখনকার পরে হতে হবে।";
    setErrors(problems);
    if (Object.keys(problems).length) return;
    const { title, body, pinned } = checked.value;
    setBusy("save");
    try {
      const db = dbClient();
      const expiresAt = expiry ? Timestamp.fromDate(expiry) : null;
      if (existing) {
        await updateDoc(doc(db, "announcements", existing.id), { title, body, pinned, expiresAt, updatedAt: serverTimestamp() });
        patch(existing.id, { title, body, pinned, expiresAt: expiry ? expiry.toISOString() : null });
      } else {
        const ref = await addDoc(collection(db, "announcements"), {
          title,
          body,
          pinned,
          publishedAt: serverTimestamp(),
          createdBy: myUid(),
          updatedAt: serverTimestamp(),
          ...(expiresAt ? { expiresAt } : {}),
        });
        data.setData((x) => [{ id: ref.id, title, body, pinned, publishedAt: new Date().toISOString(), expiresAt: expiry ? expiry.toISOString() : null }, ...(x ?? [])]);
      }
      setTab(expiry && +expiry <= Date.now() ? "expired" : "active");
      closeEditor();
      toast.success(existing ? "নোটিশ সংরক্ষণ হয়েছে" : "নোটিশ প্রকাশিত হয়েছে");
      await logAudit(existing ? "notice-edit" : "notice-create", title);
      refresh();
    } catch (e) {
      fail(e);
    } finally {
      setBusy(null);
    }
  };

  const togglePin = async (n: Notice) => {
    if (busy) return;
    setBusy(n.id);
    try {
      await updateDoc(doc(dbClient(), "announcements", n.id), { pinned: !n.pinned, updatedAt: serverTimestamp() });
      patch(n.id, { pinned: !n.pinned });
      toast.success(n.pinned ? "পিন সরানো হয়েছে" : "নোটিশ পিন করা হয়েছে");
      await logAudit("notice-edit", `${n.title}: ${n.pinned ? "পিন সরানো" : "পিন করা"}`);
      refresh();
    } catch (e) {
      fail(e);
    } finally {
      setBusy(null);
    }
  };

  const remove = async (n: Notice) => {
    if (busy) return;
    if (!(await confirm({ title: "নোটিশটি মুছবেন?", description: `“${n.title}” সাইট থেকে সরে যাবে। এটি আর ফেরানো যাবে না।`, confirmLabel: "নোটিশ মুছুন", tone: "danger" }))) return;
    setBusy(n.id);
    try {
      await deleteDoc(doc(dbClient(), "announcements", n.id));
      data.setData((x) => x?.filter((y) => y.id !== n.id));
      toast.success("নোটিশ মুছে ফেলা হয়েছে");
      await logAudit("notice-delete", n.title);
      refresh();
    } catch (e) {
      fail(e);
    } finally {
      setBusy(null);
    }
  };

  const editing = editor.notice;
  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="h1">নোটিশ</h1>
          <p className="lead mt-1">সবার জন্য জরুরি ঘোষণা দিন। চাইলে মেয়াদ দিয়ে রাখুন, সময় হলে নিজেই সরে যাবে।</p>
        </div>
        <Button icon={Plus} onClick={() => openEditor(null)}>
          নতুন নোটিশ
        </Button>
      </div>

      <Tabs
        label="নোটিশের অবস্থা"
        value={tab}
        onChange={setTab}
        items={[
          { value: "active", label: "চালু", count: active.length },
          { value: "expired", label: "মেয়াদ শেষ", count: expired.length },
        ]}
      />

      {data.loading ? (
        <SkeletonList rows={3} rowClassName="h-28" />
      ) : data.error != null ? (
        <ErrorState hint error={data.error} onRetry={data.reload} />
      ) : list.length === 0 ? (
        <EmptyState icon={Megaphone} title={tab === "active" ? "চালু কোনো নোটিশ নেই" : "মেয়াদ শেষ হওয়া কোনো নোটিশ নেই"} action={tab === "active" ? <Button icon={Plus} onClick={() => openEditor(null)}>নতুন নোটিশ</Button> : undefined}>
          {tab === "active" ? "নোটিশ দিলে সেটি সাইটের নোটিশ পাতায় ও হোম পেজে দেখা যাবে।" : "মেয়াদ পার হলে নোটিশ এখানে জমা হয়, সাইটে আর দেখা যায় না।"}
        </EmptyState>
      ) : (
        <ul className="grid gap-3">
          {list.map((n) => (
            <li key={n.id} className="card grid gap-2.5 p-4">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <h3 className="text-lg font-bold leading-snug">{n.title}</h3>
                {n.pinned && (
                  <Badge tone="warn" icon={Pin}>
                    পিন করা
                  </Badge>
                )}
              </div>
              <p className="flex flex-wrap gap-x-4 text-sm text-faint">
                {n.publishedAt && <span>প্রকাশ {dhaka(n.publishedAt, true)}</span>}
                {n.expiresAt && <span>মেয়াদ {dhaka(n.expiresAt, true)} পর্যন্ত</span>}
              </p>
              {n.body && <p className="line-clamp-3 whitespace-pre-line text-muted">{n.body}</p>}
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="outline" icon={Pencil} disabled={!!busy} onClick={() => openEditor(n)}>
                  সম্পাদনা
                </Button>
                <Button size="sm" variant="ghost" icon={n.pinned ? PinOff : Pin} loading={busy === n.id} disabled={!!busy && busy !== n.id} onClick={() => togglePin(n)}>
                  {n.pinned ? "পিন সরান" : "পিন করুন"}
                </Button>
                <Button size="sm" variant="ghost" icon={Trash2} disabled={!!busy} onClick={() => remove(n)}>
                  মুছুন
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Modal
        open={editor.open}
        wide
        dismissible={busy !== "save"}
        onClose={closeEditor}
        title={editing ? "নোটিশ সম্পাদনা" : "নতুন নোটিশ"}
        footer={
          <>
            <Button variant="ghost" disabled={busy === "save"} onClick={closeEditor}>
              বাতিল
            </Button>
            <Button loading={busy === "save"} onClick={save}>
              {editing ? "সংরক্ষণ করুন" : "প্রকাশ করুন"}
            </Button>
          </>
        }
      >
        <div className="grid gap-4">
          <Field label="শিরোনাম" error={errors.title} required>
            <Input value={form.title} maxLength={140} invalid={!!errors.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} />
          </Field>
          <Field label="বিস্তারিত" hint={`${toBn(form.body.length)} / ৩০০০`} error={errors.body}>
            <Textarea rows={6} value={form.body} maxLength={3000} invalid={!!errors.body} onChange={(e) => setForm((f) => ({ ...f, body: e.target.value }))} />
          </Field>
          <Field label="মেয়াদ শেষের সময়" hint="খালি রাখলে নোটিশ নিজে থেকে সরবে না। বাংলাদেশ সময়।" error={errors.expiresAt}>
            <div className="flex gap-2">
              <Input type="datetime-local" value={form.expiresAt} invalid={!!errors.expiresAt} onChange={(e) => setForm((f) => ({ ...f, expiresAt: e.target.value }))} />
              {form.expiresAt && (
                <Button variant="ghost" onClick={() => setForm((f) => ({ ...f, expiresAt: "" }))}>
                  মেয়াদ সরান
                </Button>
              )}
            </div>
          </Field>
          <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-line px-4 py-3">
            <input type="checkbox" className="mt-1 size-5 accent-brand" checked={form.pinned} onChange={(e) => setForm((f) => ({ ...f, pinned: e.target.checked }))} />
            <span>
              <span className="block font-bold">সবার উপরে পিন করে রাখুন</span>
              <span className="text-sm text-muted">পিন করা নোটিশ সবসময় তালিকার শুরুতে থাকে।</span>
            </span>
          </label>
        </div>
      </Modal>
    </div>
  );
}

export default function NoticesAdmin() {
  return (
    <RequirePerm perm="notices">
      <Notices />
    </RequirePerm>
  );
}
