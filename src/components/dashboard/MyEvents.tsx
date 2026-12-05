"use client";
import { CalendarCheck, Clock, MapPin, UserMinus } from "lucide-react";
import { doc, increment, writeBatch } from "firebase/firestore";
import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { useConfirm } from "@/components/ui/Confirm";
import { EmptyState, ErrorState } from "@/components/ui/EmptyState";
import { SkeletonList } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";
import { useAuth } from "@/lib/auth-context";
import { getByIds, listDocs, refreshPublic } from "@/lib/db";
import { explain } from "@/lib/errors";
import { dbClient } from "@/lib/firebase";
import { dayParts } from "@/lib/format";
import type { EventItem } from "@/lib/types";
import { useAsync } from "@/lib/use-async";

/** The events you have put your name on, upcoming ones first, with a way to take your name off. */
export default function MyEvents() {
  const auth = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const uid = auth.user?.uid ?? "";

  const list = useAsync<EventItem[]>(
    async () => {
      const regs = await listDocs<{ eventId: string }>("eventRegistrations", { where: [["uid", "==", uid]], limit: 100 });
      const events = await getByIds<EventItem>(dbClient(), "events", regs.map((r) => r.eventId));
      return events.sort((a, b) => +new Date(a.startsAt) - +new Date(b.startsAt));
    },
    `my-events:${uid}`,
    !!uid,
  );

  const now = Date.now();
  const all = list.data ?? [];
  const upcoming = all.filter((e) => +new Date(e.startsAt) >= now);
  const past = all.filter((e) => +new Date(e.startsAt) < now).reverse();

  const leave = async (e: EventItem) => {
    const ok = await confirm({ title: "নাম প্রত্যাহার করবেন?", description: `“${e.title}” ইভেন্টের তালিকা থেকে আপনার নাম সরে যাবে।`, confirmLabel: "নাম প্রত্যাহার করুন", tone: "danger" });
    if (!ok) return;
    try {
      const db = dbClient();
      const batch = writeBatch(db);
      batch.delete(doc(db, "eventRegistrations", `${e.id}_${uid}`));
      batch.update(doc(db, "events", e.id), { registeredCount: increment(-1) });
      await batch.commit();
      list.setData((x) => x?.filter((y) => y.id !== e.id));
      toast.success("নাম প্রত্যাহার করা হয়েছে");
      void refreshPublic("/events", `/events/${e.id}`);
    } catch (err) {
      toast.error(explain(err).message);
    }
  };

  const row = (e: EventItem, isPast: boolean) => {
    const d = dayParts(e.startsAt);
    return (
      <li key={e.id} className={`card card-pad flex flex-wrap items-center gap-x-5 gap-y-3 ${isPast ? "opacity-75" : ""}`}>
        <div className="grid w-16 shrink-0 place-items-center rounded-xl bg-surface-2 py-2 text-center">
          <span className={`text-2xl font-extrabold leading-none tabular-nums ${isPast ? "text-muted" : "text-brand"}`}>{d.day}</span>
          <span className="text-xs font-semibold">{d.month}</span>
        </div>
        <div className="min-w-0 flex-1">
          <Link href={`/events/${e.id}`} className="text-lg font-bold leading-snug hover:text-brand">
            {e.title}
          </Link>
          <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
            <span className="inline-flex items-center gap-1.5">
              <Clock className="size-4" aria-hidden />
              {d.weekday}, {d.time}
            </span>
            {e.venue && (
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="size-4" aria-hidden />
                {e.venue}
              </span>
            )}
          </p>
        </div>
        {isPast ? <Badge>শেষ হয়েছে</Badge> : <Button size="sm" variant="ghost" icon={UserMinus} onClick={() => leave(e)}>নাম প্রত্যাহার</Button>}
      </li>
    );
  };

  return (
    <div className="grid gap-6">
      <div>
        <h1 className="h2">আমার ইভেন্ট</h1>
        <p className="mt-1 text-muted">যেসব ইভেন্টে আপনি নাম লিখিয়েছেন।</p>
      </div>
      {list.loading ? (
        <SkeletonList rows={3} rowClassName="h-24" />
      ) : list.error != null ? (
        <ErrorState error={list.error} onRetry={list.reload} />
      ) : all.length === 0 ? (
        <EmptyState icon={CalendarCheck} title="এখনো কোনো ইভেন্টে নাম লেখাননি" action={<Button href="/events">ইভেন্ট দেখুন</Button>}>
          ইভেন্টের পাতায় গিয়ে “নাম লেখান” চাপলে এখানে তালিকা হবে।
        </EmptyState>
      ) : (
        <>
          {upcoming.length > 0 && (
            <section aria-labelledby="up">
              <h3 id="up" className="mb-3 font-bold">
                আসছে
              </h3>
              <ul className="grid gap-3">{upcoming.map((e) => row(e, false))}</ul>
            </section>
          )}
          {past.length > 0 && (
            <section aria-labelledby="gone">
              <h3 id="gone" className="mb-3 font-bold">
                আগের
              </h3>
              <ul className="grid gap-3">{past.map((e) => row(e, true))}</ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}
