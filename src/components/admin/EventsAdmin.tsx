"use client";
import { CalendarDays, Clock, Download, ExternalLink, MapPin, Pencil, Plus, RefreshCw, Trash2, UserMinus, Users } from "lucide-react";
import { Timestamp, addDoc, collection, deleteDoc, doc, getCountFromServer, getDocs, increment, limit, query, serverTimestamp, updateDoc, where, writeBatch } from "firebase/firestore";
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button, IconButton } from "@/components/ui/Button";
import { Callout } from "@/components/ui/Callout";
import { useConfirm } from "@/components/ui/Confirm";
import { EmptyState, ErrorState } from "@/components/ui/EmptyState";
import { Field, Input, Textarea } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { SkeletonList } from "@/components/ui/Skeleton";
import { Tabs } from "@/components/ui/Tabs";
import { useToast } from "@/components/ui/Toast";
import { myUid } from "@/lib/admin";
import { downloadCsv } from "@/lib/csv";
import { chunk, listDocs, logAudit, refreshPublic } from "@/lib/db";
import { explain } from "@/lib/errors";
import { dbClient } from "@/lib/firebase";
import { dayParts, dhaka, num, sl, toBn } from "@/lib/format";
import type { EventItem } from "@/lib/types";
import { useAsync } from "@/lib/use-async";
import { toLocalInput, validateEvent, type Errors, type EventInput } from "@/lib/validators";
import RequirePerm from "./RequirePerm";

type Tab = "upcoming" | "past";
type Form = { title: string; description: string; venue: string; startsAt: string; capacity: string };
type Reg = { id: string; uid: string; name: string; createdAt?: string };

const BLANK: Form = { title: "", description: "", venue: "", startsAt: "", capacity: "0" };

/** Each delete in a batch makes the security rules look up the admin role; Firestore allows 20 lookups per batch, so six at a time stays well under. */
const REG_BATCH = 6;

async function deleteRegistrations(eventId: string): Promise<void> {
  const db = dbClient();
  for (let round = 0; round < 60; round++) {
    const snap = await getDocs(query(collection(db, "eventRegistrations"), where("eventId", "==", eventId), limit(200)));
    if (snap.empty) return;
    for (const part of chunk(snap.docs, REG_BATCH)) {
      const batch = writeBatch(db);
      for (const d of part) batch.delete(d.ref);
      await batch.commit();
    }
  }
}

/** Everyone who put their name on one event, with a way to take a name off and to download the list. */
function Attendees({ event, onClose, onCount }: { event: EventItem; onClose: () => void; onCount: (id: string, count: number) => void }) {
  const toast = useToast();
  const confirm = useConfirm();
  const [busy, setBusy] = useState<string | null>(null);
  const regs = useAsync<Reg[]>(() => listDocs<Reg>("eventRegistrations", { where: [["eventId", "==", event.id]], orderBy: ["createdAt", "asc"], limit: 1000 }), `attendees:${event.id}`);
  const rows = regs.data ?? [];
  const drift = regs.data !== undefined && rows.length !== event.registeredCount;

  const remove = async (r: Reg) => {
    const ok = await confirm({ title: `${r.name}-এর নাম সরাবেন?`, description: "তিনি চাইলে ইভেন্টের পাতা থেকে আবার নাম লেখাতে পারবেন।", confirmLabel: "নাম সরান", tone: "danger" });
    if (!ok || busy) return;
    setBusy(r.id);
    try {
      const db = dbClient();
      const batch = writeBatch(db);
      batch.delete(doc(db, "eventRegistrations", r.id));
      if (event.registeredCount > 0) batch.update(doc(db, "events", event.id), { registeredCount: increment(-1), updatedAt: serverTimestamp() });
      await batch.commit();
      regs.setData((x) => x?.filter((y) => y.id !== r.id));
      onCount(event.id, Math.max(0, event.registeredCount - 1));
      toast.success("নাম সরানো হয়েছে");
      await logAudit("event-attendee-remove", `${event.title}: ${r.name}`);
      void refreshPublic("/events", `/events/${event.id}`);
    } catch (e) {
      toast.error(explain(e).message);
    } finally {
      setBusy(null);
    }
  };

  const recount = async () => {
    setBusy("recount");
    try {
      const db = dbClient();
      const snap = await getCountFromServer(query(collection(db, "eventRegistrations"), where("eventId", "==", event.id)));
      const n = snap.data().count;
      await updateDoc(doc(db, "events", event.id), { registeredCount: n, updatedAt: serverTimestamp() });
      onCount(event.id, n);
      toast.success(`সংখ্যা মেলানো হয়েছে, এখন ${num(n)} জন`);
      await logAudit("event-recount", event.title);
      void refreshPublic("/events", `/events/${event.id}`);
    } catch (e) {
      toast.error(explain(e).message);
    } finally {
      setBusy(null);
    }
  };

  const download = () => {
    const stamp = new Date().toISOString().slice(0, 10);
    downloadCsv(`attendees-${stamp}.csv`, [["ক্রম", "নাম", "নাম লেখানোর সময়"], ...rows.map((r, i) => [i + 1, r.name, r.createdAt ? toLocalInput(new Date(r.createdAt)).replace("T", " ") : ""])]);
  };

  return (
    <Modal
      open
      wide
      onClose={onClose}
      title={event.title}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            বন্ধ করুন
          </Button>
          <div className="flex-1" />
          <Button variant="outline" icon={Download} disabled={rows.length === 0} onClick={download}>
            CSV নামান
          </Button>
        </>
      }
    >
      <div className="grid gap-4">
        <p className="text-muted">
          {num(rows.length)} জন নাম লিখিয়েছেন{event.capacity > 0 && `, আসন ${num(event.capacity)}টি`}।
        </p>
        {drift && (
          <Callout
            tone="warn"
            title="গণনা মিলছে না"
            action={
              <Button size="sm" variant="outline" icon={RefreshCw} loading={busy === "recount"} onClick={recount}>
                মিলিয়ে নিন
              </Button>
            }
          >
            ইভেন্টে লেখা সংখ্যা {num(event.registeredCount)}, তালিকায় আছেন {num(rows.length)} জন।
          </Callout>
        )}
        {regs.loading ? (
          <SkeletonList rows={4} rowClassName="h-12" />
        ) : regs.error != null ? (
          <ErrorState hint error={regs.error} onRetry={regs.reload} />
        ) : rows.length === 0 ? (
          <EmptyState icon={Users} title="এখনো কেউ নাম লেখাননি">
            সদস্যরা ইভেন্টের পাতা থেকে নাম লেখালে এখানে তালিকা হবে।
          </EmptyState>
        ) : (
          <ol className="divide-y divide-line rounded-2xl border border-line">
            {rows.map((r, i) => (
              <li key={r.id} className="flex items-center gap-3 px-4 py-2">
                <span className="w-8 shrink-0 text-sm tabular-nums text-faint">{sl(i + 1)}</span>
                <span className="min-w-0 flex-1 truncate font-semibold">{r.name}</span>
                <span className="hidden text-xs text-faint sm:block">{dhaka(r.createdAt, true)}</span>
                <IconButton label={`${r.name}-এর নাম সরান`} icon={UserMinus} size="sm" disabled={!!busy} onClick={() => remove(r)} />
              </li>
            ))}
          </ol>
        )}
      </div>
    </Modal>
  );
}

function Events() {
  const toast = useToast();
  const confirm = useConfirm();
  const [tab, setTab] = useState<Tab>("upcoming");
  const [busy, setBusy] = useState<string | null>(null);
  const [editor, setEditor] = useState<{ open: boolean; event: EventItem | null }>({ open: false, event: null });
  const [form, setForm] = useState<Form>(BLANK);
  const [errors, setErrors] = useState<Errors<keyof EventInput>>({});
  const [attending, setAttending] = useState<string | null>(null);

  const data = useAsync(() => listDocs<EventItem>("events", { orderBy: ["startsAt", "desc"], limit: 200 }), "admin-events");
  const now = Date.now();
  const { upcoming, past } = useMemo(() => {
    const all = data.data ?? [];
    return {
      upcoming: all.filter((e) => +new Date(e.startsAt) >= now).sort((a, b) => +new Date(a.startsAt) - +new Date(b.startsAt)),
      past: all.filter((e) => +new Date(e.startsAt) < now),
    };
    // `now` is read once per render on purpose: the split only needs to be right to the minute.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.data]);
  const list = tab === "upcoming" ? upcoming : past;
  const attendeeEvent = (data.data ?? []).find((e) => e.id === attending) ?? null;

  const patch = (id: string, change: Partial<EventItem>) => data.setData((x) => x?.map((e) => (e.id === id ? { ...e, ...change } : e)));

  const openEditor = (event: EventItem | null) => {
    setForm(event ? { title: event.title, description: event.description ?? "", venue: event.venue ?? "", startsAt: toLocalInput(new Date(event.startsAt)), capacity: String(event.capacity) } : BLANK);
    setErrors({});
    setEditor({ open: true, event });
  };
  const closeEditor = () => setEditor((s) => ({ ...s, open: false }));

  const save = async () => {
    if (busy) return;
    const checked = validateEvent(form);
    const problems: Errors<keyof EventInput> = { ...checked.errors };
    const existing = editor.event;
    if (!problems.capacity && existing && checked.value.capacity > 0 && checked.value.capacity < existing.registeredCount) {
      problems.capacity = `এখন ${num(existing.registeredCount)} জন নাম লিখিয়েছেন, আসন তার চেয়ে কম রাখা যাবে না।`;
    }
    setErrors(problems);
    if (Object.keys(problems).length || !checked.value.startsAt) return;
    const { title, description, venue, capacity, startsAt } = checked.value;
    setBusy("save");
    try {
      const db = dbClient();
      const when = Timestamp.fromDate(startsAt);
      let id = existing?.id ?? "";
      if (existing) {
        await updateDoc(doc(db, "events", existing.id), { title, description, venue, startsAt: when, capacity, updatedAt: serverTimestamp() });
        patch(existing.id, { title, description, venue, capacity, startsAt: startsAt.toISOString() });
      } else {
        const ref = await addDoc(collection(db, "events"), { title, description, venue, startsAt: when, capacity, registeredCount: 0, createdAt: serverTimestamp(), createdBy: myUid(), updatedAt: serverTimestamp() });
        id = ref.id;
        data.setData((x) => [{ id, title, description, venue, capacity, registeredCount: 0, startsAt: startsAt.toISOString(), createdAt: new Date().toISOString() }, ...(x ?? [])]);
      }
      setTab(+startsAt >= Date.now() ? "upcoming" : "past");
      closeEditor();
      toast.success(existing ? "ইভেন্ট সংরক্ষণ হয়েছে" : "ইভেন্ট তৈরি হয়েছে");
      await logAudit(existing ? "event-edit" : "event-create", title);
      void refreshPublic("/events", `/events/${id}`, "/");
    } catch (e) {
      toast.error(explain(e).message);
    } finally {
      setBusy(null);
    }
  };

  const remove = async (e: EventItem) => {
    const ok = await confirm({
      title: "ইভেন্টটি মুছবেন?",
      description: `“${e.title}” এবং ${num(e.registeredCount)} জনের নাম লেখানোর তালিকা মুছে যাবে। এটি আর ফেরানো যাবে না।`,
      confirmLabel: "ইভেন্ট মুছুন",
      tone: "danger",
    });
    if (!ok || busy) return;
    setBusy(e.id);
    try {
      await deleteRegistrations(e.id);
      await deleteDoc(doc(dbClient(), "events", e.id));
      data.setData((x) => x?.filter((y) => y.id !== e.id));
      toast.success("ইভেন্ট মুছে ফেলা হয়েছে");
      await logAudit("event-delete", e.title);
      void refreshPublic("/events", `/events/${e.id}`, "/");
    } catch (err) {
      toast.error(explain(err).message);
      data.reload();
    } finally {
      setBusy(null);
    }
  };

  const row = (e: EventItem) => {
    const d = dayParts(e.startsAt);
    const full = e.capacity > 0 && e.registeredCount >= e.capacity;
    const fill = e.capacity > 0 ? Math.min(100, Math.round((e.registeredCount / e.capacity) * 100)) : 0;
    const isPast = +new Date(e.startsAt) < now;
    return (
      <li key={e.id} className="card grid gap-3 p-4">
        <div className="flex flex-wrap items-start gap-x-4 gap-y-3">
          <div className="grid w-16 shrink-0 place-items-center rounded-xl bg-surface-2 py-2 text-center">
            <span className={`text-2xl font-extrabold leading-none tabular-nums ${isPast ? "text-muted" : "text-brand"}`}>{d.day}</span>
            <span className="text-xs font-semibold">{d.month}</span>
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="text-lg font-bold leading-snug">{e.title}</h3>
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
          {full && !isPast && <Badge tone="warn">আসন পূর্ণ</Badge>}
        </div>

        <div className="grid gap-1.5">
          <p className="text-sm text-muted">
            <span className="font-bold text-ink">{num(e.registeredCount)}</span> জন নাম লিখিয়েছেন{e.capacity > 0 ? `, আসন ${num(e.capacity)}টি` : ", আসন সীমাহীন"}
          </p>
          {e.capacity > 0 && (
            <div className="h-1.5 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-label="আসন পূরণ" aria-valuemin={0} aria-valuemax={100} aria-valuenow={fill}>
              <div className={`h-full rounded-full ${full ? "bg-warn" : "bg-brand"}`} style={{ width: `${fill}%` }} />
            </div>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" icon={Users} disabled={!!busy} onClick={() => setAttending(e.id)}>
            অংশগ্রহণকারী
          </Button>
          <Button size="sm" variant="ghost" icon={Pencil} disabled={!!busy} onClick={() => openEditor(e)}>
            সম্পাদনা
          </Button>
          <Button size="sm" variant="ghost" icon={ExternalLink} href={`/events/${e.id}`}>
            সাইটে দেখুন
          </Button>
          <Button size="sm" variant="ghost" icon={Trash2} loading={busy === e.id} disabled={!!busy && busy !== e.id} onClick={() => remove(e)}>
            মুছুন
          </Button>
        </div>
      </li>
    );
  };

  const editing = editor.event;
  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="h1">ইভেন্ট</h1>
          <p className="lead mt-1">ব্যাচের অনুষ্ঠান তৈরি করুন, কারা আসছেন দেখুন।</p>
        </div>
        <Button icon={Plus} onClick={() => openEditor(null)}>
          নতুন ইভেন্ট
        </Button>
      </div>

      <Tabs
        label="সময় অনুযায়ী"
        value={tab}
        onChange={setTab}
        items={[
          { value: "upcoming", label: "আসছে", count: upcoming.length },
          { value: "past", label: "শেষ হয়েছে", count: past.length },
        ]}
      />

      {data.loading ? (
        <SkeletonList rows={3} rowClassName="h-40" />
      ) : data.error != null ? (
        <ErrorState hint error={data.error} onRetry={data.reload} />
      ) : list.length === 0 ? (
        <EmptyState
          icon={CalendarDays}
          title={tab === "upcoming" ? "আসন্ন কোনো ইভেন্ট নেই" : "শেষ হওয়া কোনো ইভেন্ট নেই"}
          action={tab === "upcoming" ? <Button icon={Plus} onClick={() => openEditor(null)}>নতুন ইভেন্ট</Button> : undefined}
        >
          {tab === "upcoming" ? "ইভেন্ট তৈরি করলে সদস্যরা সাইট থেকে নাম লেখাতে পারবেন।" : "ইভেন্টের তারিখ পার হলে সেগুলো এখানে জমা হবে।"}
        </EmptyState>
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2">{list.map(row)}</ul>
      )}

      {attendeeEvent && <Attendees event={attendeeEvent} onClose={() => setAttending(null)} onCount={(id, n) => patch(id, { registeredCount: n })} />}

      <Modal
        open={editor.open}
        wide
        dismissible={busy !== "save"}
        onClose={closeEditor}
        title={editing ? "ইভেন্ট সম্পাদনা" : "নতুন ইভেন্ট"}
        footer={
          <>
            <Button variant="ghost" disabled={busy === "save"} onClick={closeEditor}>
              বাতিল
            </Button>
            <Button loading={busy === "save"} onClick={save}>
              {editing ? "সংরক্ষণ করুন" : "ইভেন্ট তৈরি করুন"}
            </Button>
          </>
        }
      >
        <div className="grid gap-4">
          <Field label="ইভেন্টের নাম" error={errors.title} required>
            <Input value={form.title} maxLength={120} invalid={!!errors.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="তারিখ ও সময়" hint="বাংলাদেশ সময় অনুযায়ী।" error={errors.startsAt} required>
              <Input type="datetime-local" value={form.startsAt} invalid={!!errors.startsAt} onChange={(e) => setForm((f) => ({ ...f, startsAt: e.target.value }))} />
            </Field>
            <Field label="আসন সংখ্যা" hint="০ লিখলে আসন সীমাহীন।" error={errors.capacity}>
              <Input inputMode="numeric" value={form.capacity} invalid={!!errors.capacity} onChange={(e) => setForm((f) => ({ ...f, capacity: e.target.value }))} />
            </Field>
          </div>
          <Field label="স্থান" error={errors.venue}>
            <Input value={form.venue} maxLength={160} invalid={!!errors.venue} onChange={(e) => setForm((f) => ({ ...f, venue: e.target.value }))} placeholder="যেমন স্কুলের মাঠ" />
          </Field>
          <Field label="বিবরণ" hint={`${toBn(form.description.length)} / ২০০০`} error={errors.description}>
            <Textarea rows={5} value={form.description} maxLength={2000} invalid={!!errors.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} placeholder="কী হবে, কী আনতে হবে, কখন কোথায় জড়ো হবেন" />
          </Field>
        </div>
      </Modal>
    </div>
  );
}

export default function EventsAdmin() {
  return (
    <RequirePerm perm="events">
      <Events />
    </RequirePerm>
  );
}
