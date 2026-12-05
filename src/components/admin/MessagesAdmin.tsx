"use client";
import { CheckCheck, Inbox, Mail, RotateCcw, Trash2 } from "lucide-react";
import { deleteDoc, deleteField, doc, serverTimestamp, updateDoc } from "firebase/firestore";
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button, buttonClass } from "@/components/ui/Button";
import { useConfirm } from "@/components/ui/Confirm";
import { EmptyState, ErrorState } from "@/components/ui/EmptyState";
import { SkeletonList } from "@/components/ui/Skeleton";
import { Tabs } from "@/components/ui/Tabs";
import { useToast } from "@/components/ui/Toast";
import { myUid } from "@/lib/admin";
import { listDocs, logAudit } from "@/lib/db";
import { explain } from "@/lib/errors";
import { dbClient } from "@/lib/firebase";
import { dhaka, timeAgo } from "@/lib/format";
import type { Message } from "@/lib/types";
import { useAsync } from "@/lib/use-async";
import RequirePerm from "./RequirePerm";

type Tab = Message["status"];

/** A message is long enough to hide behind "read all" past this many characters. */
const SHORT = 220;

function Messages() {
  const toast = useToast();
  const confirm = useConfirm();
  const [tab, setTab] = useState<Tab>("new");
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState<string | null>(null);

  const data = useAsync(() => listDocs<Message>("supportMessages", { orderBy: ["createdAt", "desc"], limit: 200 }), "admin-messages");
  const all = useMemo(() => data.data ?? [], [data.data]);
  const counts = useMemo(() => ({ new: all.filter((m) => m.status === "new").length, resolved: all.filter((m) => m.status === "resolved").length }), [all]);
  const list = useMemo(() => all.filter((m) => m.status === tab), [all, tab]);

  const fail = (e: unknown) => toast.error(explain(e).message);
  const toggleOpen = (id: string) =>
    setOpen((s) => {
      const next = new Set(s);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  const setStatus = async (m: Message, status: Tab) => {
    if (busy) return;
    setBusy(m.id);
    try {
      // Resolving records who did it and when; reopening clears both, which the security rules accept.
      const change = status === "resolved" ? { status, resolvedBy: myUid(), resolvedAt: serverTimestamp() } : { status, resolvedBy: deleteField(), resolvedAt: deleteField() };
      await updateDoc(doc(dbClient(), "supportMessages", m.id), change);
      data.setData((x) => x?.map((y) => (y.id === m.id ? { ...y, status } : y)));
      toast.success(status === "resolved" ? "বার্তা নিষ্পন্ন করা হয়েছে" : "বার্তা আবার খোলা হয়েছে");
      await logAudit(status === "resolved" ? "message-resolve" : "message-reopen", m.subject);
    } catch (e) {
      fail(e);
    } finally {
      setBusy(null);
    }
  };

  const remove = async (m: Message) => {
    if (busy) return;
    if (!(await confirm({ title: "বার্তাটি মুছবেন?", description: `${m.name}-এর পাঠানো “${m.subject}” আর ফেরানো যাবে না।`, confirmLabel: "বার্তা মুছুন", tone: "danger" }))) return;
    setBusy(m.id);
    try {
      await deleteDoc(doc(dbClient(), "supportMessages", m.id));
      data.setData((x) => x?.filter((y) => y.id !== m.id));
      toast.success("বার্তা মুছে ফেলা হয়েছে");
      await logAudit("message-delete", m.subject);
    } catch (e) {
      fail(e);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="grid gap-5">
      <div>
        <h1 className="h1">বার্তা</h1>
        <p className="lead mt-1">যোগাযোগ ফর্মে আসা বার্তা। উত্তর দিয়ে নিষ্পন্ন করে রাখুন।</p>
      </div>

      <Tabs
        label="বার্তার অবস্থা"
        value={tab}
        onChange={setTab}
        items={[
          { value: "new", label: "নতুন", count: counts.new },
          { value: "resolved", label: "নিষ্পন্ন", count: counts.resolved },
        ]}
      />

      {data.loading ? (
        <SkeletonList rows={3} rowClassName="h-36" />
      ) : data.error != null ? (
        <ErrorState hint error={data.error} onRetry={data.reload} />
      ) : list.length === 0 ? (
        <EmptyState icon={Inbox} title={tab === "new" ? "নতুন কোনো বার্তা নেই" : "নিষ্পন্ন বার্তা নেই"}>
          {tab === "new" ? "সব বার্তার উত্তর দেওয়া হয়েছে। কেউ যোগাযোগ ফর্ম ব্যবহার করলে এখানে দেখা যাবে।" : "নিষ্পন্ন করা বার্তা এখানে জমা থাকবে।"}
        </EmptyState>
      ) : (
        <ul className="grid gap-3">
          {list.map((m) => {
            const long = m.message.length > SHORT;
            const expanded = open.has(m.id);
            return (
              <li key={m.id} className="card grid gap-3 p-4">
                <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
                  <div className="min-w-0">
                    <h3 className="text-lg font-bold leading-snug">{m.subject}</h3>
                    <p className="mt-0.5 flex flex-wrap gap-x-4 text-sm text-muted">
                      <span className="font-semibold">{m.name}</span>
                      <a href={`mailto:${m.email}`} className="break-all text-brand underline-offset-4 hover:underline">
                        {m.email}
                      </a>
                    </p>
                  </div>
                  <div className="flex items-center gap-2 text-sm text-faint">
                    {m.status === "new" && <Badge tone="warn">নতুন</Badge>}
                    <time dateTime={m.createdAt} title={dhaka(m.createdAt, true)}>
                      {timeAgo(m.createdAt)}
                    </time>
                  </div>
                </div>
                <p className="whitespace-pre-line rounded-2xl bg-surface-2 px-4 py-3 text-[0.95rem]">{long && !expanded ? `${m.message.slice(0, SHORT).trimEnd()}…` : m.message}</p>
                {long && (
                  <button type="button" onClick={() => toggleOpen(m.id)} className="justify-self-start text-sm font-semibold text-brand underline-offset-4 hover:underline">
                    {expanded ? "সংক্ষেপে দেখুন" : "পুরোটা পড়ুন"}
                  </button>
                )}
                <div className="flex flex-wrap gap-2">
                  <a href={`mailto:${m.email}?subject=${encodeURIComponent(`Re: ${m.subject}`)}`} className={buttonClass({ size: "sm", variant: m.status === "new" ? "primary" : "outline" })}>
                    <Mail className="size-[1.15em]" aria-hidden />
                    ইমেইলে উত্তর দিন
                  </a>
                  {m.status === "new" ? (
                    <Button size="sm" variant="outline" icon={CheckCheck} loading={busy === m.id} disabled={!!busy && busy !== m.id} onClick={() => setStatus(m, "resolved")}>
                      নিষ্পন্ন করুন
                    </Button>
                  ) : (
                    <Button size="sm" variant="ghost" icon={RotateCcw} loading={busy === m.id} disabled={!!busy && busy !== m.id} onClick={() => setStatus(m, "new")}>
                      আবার খুলুন
                    </Button>
                  )}
                  <Button size="sm" variant="ghost" icon={Trash2} disabled={!!busy} onClick={() => remove(m)}>
                    মুছুন
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export default function MessagesAdmin() {
  return (
    <RequirePerm perm="messages">
      <Messages />
    </RequirePerm>
  );
}
