"use client";
import { CheckCircle2, Hourglass, UserCheck, UserMinus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { useConfirm } from "@/components/ui/Confirm";
import { Skeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";
import { useAuth } from "@/lib/auth-context";
import { explain } from "@/lib/errors";
import { toBn } from "@/lib/format";
import { useAsync } from "@/lib/use-async";

type Props = { id: string; title: string; capacity: number; registeredCount: number; past: boolean };

/**
 * "Put my name on the list" for one event. Only verified members can. Joining writes the member's own registration and adds one
 * to the event's counter in a single batch (the security rules insist on both), and leaving does the opposite.
 */
export default function RsvpButton({ id, title, capacity, registeredCount, past }: Props) {
  const auth = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const [count, setCount] = useState(registeredCount);
  const [busy, setBusy] = useState(false);

  const mine = useAsync<boolean>(
    async () => {
      const [{ doc, getDoc }, { dbClient }] = await Promise.all([import("firebase/firestore"), import("@/lib/firebase")]);
      return (await getDoc(doc(dbClient(), "eventRegistrations", `${id}_${auth.user!.uid}`))).exists();
    },
    `rsvp:${id}:${auth.user?.uid ?? ""}`,
    auth.isMember && !past,
  );

  const left = capacity > 0 ? Math.max(0, capacity - count) : null;
  const full = left === 0;
  const joined = mine.data === true;

  const run = async (join: boolean) => {
    const user = auth.user;
    if (!user || busy) return;
    if (!join && !(await confirm({ title: "নাম প্রত্যাহার করবেন?", description: `“${title}” ইভেন্টের তালিকা থেকে আপনার নাম সরে যাবে। আসন থাকলে পরে আবার লেখাতে পারবেন।`, confirmLabel: "নাম প্রত্যাহার করুন", tone: "danger" }))) return;
    setBusy(true);
    try {
      const [{ doc, increment, serverTimestamp, writeBatch }, { dbClient }] = await Promise.all([import("firebase/firestore"), import("@/lib/firebase")]);
      const db = dbClient();
      const registration = doc(db, "eventRegistrations", `${id}_${user.uid}`);
      const batch = writeBatch(db);
      if (join) {
        const name = auth.profile?.name || user.displayName || user.email?.split("@")[0] || "সদস্য";
        batch.set(registration, { eventId: id, uid: user.uid, name, createdAt: serverTimestamp() });
        batch.update(doc(db, "events", id), { registeredCount: increment(1) });
      } else {
        batch.delete(registration);
        batch.update(doc(db, "events", id), { registeredCount: increment(-1) });
      }
      await batch.commit();
      setCount((c) => Math.max(0, c + (join ? 1 : -1)));
      mine.setData(join);
      toast.success(join ? "নাম লেখানো হয়েছে" : "নাম প্রত্যাহার করা হয়েছে");
      void import("@/lib/db").then((m) => m.refreshPublic("/events", `/events/${id}`));
    } catch (e) {
      const denied = (e as { code?: string })?.code === "permission-denied";
      toast.error(join && denied ? "আসন শেষ হয়ে গেছে, অথবা ইভেন্টটি আর নাম নিচ্ছে না। পাতাটি নতুন করে খুলে দেখুন।" : explain(e).message);
    } finally {
      setBusy(false);
    }
  };

  const summary = (
    <p className="flex flex-wrap items-center gap-2 text-sm text-muted">
      <span>{toBn(count)} জন নাম লিখিয়েছেন</span>
      {left !== null && <Badge tone={full ? "warn" : "ok"}>{full ? "আসন শেষ" : `${toBn(left)}টি আসন ফাঁকা`}</Badge>}
    </p>
  );

  let action;
  if (past) action = <Badge icon={Hourglass}>ইভেন্টটি শেষ হয়েছে</Badge>;
  else if (auth.loading) action = <Skeleton className="h-12 w-48" />;
  else if (!auth.signedIn)
    action = (
      <Link href={`/login?next=/events/${id}`} className="btn btn-primary btn-lg">
        লগইন করে নাম লেখান
      </Link>
    );
  else if (!auth.isMember)
    action = <p className="rounded-2xl bg-warn-soft px-4 py-3 text-sm">ইভেন্টে নাম লেখাতে অ্যাকাউন্ট যাচাই হতে হবে। {auth.account?.status === "rejected" ? "অ্যাডমিনের মন্তব্য দেখতে" : "অবস্থা দেখতে"} <Link href="/dashboard" className="font-bold text-brand underline underline-offset-4">ড্যাশবোর্ডে যান</Link>।</p>;
  else if (mine.loading) action = <Skeleton className="h-12 w-48" />;
  else if (mine.error != null)
    action = (
      <Button variant="outline" onClick={mine.reload}>
        আবার চেষ্টা করুন
      </Button>
    );
  else if (joined)
    action = (
      <div className="flex flex-wrap items-center gap-3">
        <Badge tone="ok" icon={CheckCircle2} className="!px-3 !py-1.5 !text-sm">
          আপনার নাম লেখা আছে
        </Badge>
        <Button variant="ghost" icon={UserMinus} loading={busy} onClick={() => run(false)}>
          নাম প্রত্যাহার করুন
        </Button>
      </div>
    );
  else
    action = (
      <Button size="lg" icon={UserCheck} loading={busy} disabled={full} onClick={() => run(true)}>
        {full ? "আসন শেষ" : "নাম লেখান"}
      </Button>
    );

  return (
    <div className="grid gap-3">
      {summary}
      {action}
    </div>
  );
}
