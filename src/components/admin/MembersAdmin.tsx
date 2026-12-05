"use client";
import { Ban, Check, CheckCheck, ExternalLink, RotateCcw, Search, Trash2, Users, X } from "lucide-react";
import { doc, serverTimestamp, updateDoc, writeBatch } from "firebase/firestore";
import { useMemo, useState } from "react";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { useConfirm } from "@/components/ui/Confirm";
import { EmptyState, ErrorState } from "@/components/ui/EmptyState";
import { Field, Input } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { SkeletonList } from "@/components/ui/Skeleton";
import { Tabs } from "@/components/ui/Tabs";
import { useToast } from "@/components/ui/Toast";
import { recountMembers, setMemberStatus } from "@/lib/admin";
import { ACCOUNT_STATUS, VISIBILITY } from "@/lib/constants";
import { listDocs, logAudit, refreshPublic } from "@/lib/db";
import { explain } from "@/lib/errors";
import { dbClient } from "@/lib/firebase";
import { dhaka, fromBn, num, toBn } from "@/lib/format";
import type { Account, AccountStatus, Profile } from "@/lib/types";
import { useAsync } from "@/lib/use-async";
import RequirePerm from "./RequirePerm";
import ReasonModal from "./ReasonModal";

type Row = { id: string; email?: string; status: AccountStatus; note?: string; createdAt?: string; profile: Profile | null };
type Tab = AccountStatus | "all";

const PAGE = 40;
const ACTION: Record<AccountStatus, string> = { verified: "member-approve", rejected: "member-reject", suspended: "member-suspend", pending: "member-pending" };
const DONE: Record<AccountStatus, string> = { verified: "অনুমোদন করা হয়েছে", rejected: "প্রত্যাখ্যান করা হয়েছে", suspended: "স্থগিত করা হয়েছে", pending: "অপেক্ষায় ফেরানো হয়েছে" };
const label = (r: Row) => r.profile?.name || r.email || r.id;

function Members() {
  const toast = useToast();
  const confirm = useConfirm();
  const [tab, setTab] = useState<Tab>("pending");
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [detail, setDetail] = useState<Row | null>(null);
  const [asking, setAsking] = useState<{ rows: Row[]; status: "rejected" | "suspended" } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [more, setMore] = useState({ sig: "", n: PAGE });
  const [nameDraft, setNameDraft] = useState<string | null>(null);

  const data = useAsync<Row[]>(
    async () => {
      const [users, profiles] = await Promise.all([
        listDocs<Account & { statusNote?: string }>("users", { orderBy: ["createdAt", "desc"], limit: 1000 }),
        listDocs<Profile>("publicProfiles", { limit: 1000 }),
      ]);
      const byId = new Map(profiles.map((p) => [p.id, p]));
      return users.map((u) => ({ id: u.id, email: u.email, status: u.status, note: u.statusNote, createdAt: u.createdAt, profile: byId.get(u.id) ?? null }));
    },
    "admin-members",
  );
  const rows = useMemo(() => data.data ?? [], [data.data]);

  const counts = useMemo(() => {
    const c: Record<Tab, number> = { all: rows.length, pending: 0, verified: 0, rejected: 0, suspended: 0 };
    for (const r of rows) c[r.status]++;
    return c;
  }, [rows]);

  const list = useMemo(() => {
    const tokens = fromBn(q).toLowerCase().split(/\s+/).filter(Boolean);
    return rows
      .filter((r) => tab === "all" || r.status === tab)
      .filter((r) => {
        if (!tokens.length) return true;
        const p = r.profile;
        const hay = fromBn([p?.name, r.email, p?.roll, p?.school, p?.district, p?.group].filter(Boolean).join(" ")).toLowerCase();
        return tokens.every((t) => hay.includes(t));
      });
  }, [rows, tab, q]);

  const sig = `${tab}|${q}`;
  const limit = more.sig === sig ? more.n : PAGE;
  const shown = list.slice(0, limit);

  const patch = (ids: string[], fn: (r: Row) => Row) => data.setData((all) => all?.map((r) => (ids.includes(r.id) ? fn(r) : r)));

  const change = async (target: Row[], status: AccountStatus, note = "") => {
    if (!target.length || busy) return;
    setBusy(target.length === 1 ? target[0].id : "bulk");
    try {
      await setMemberStatus(target.map((r) => ({ id: r.id, hasProfile: !!r.profile })), status, note);
      patch(target.map((r) => r.id), (r) => ({ ...r, status, note, profile: r.profile ? { ...r.profile, verified: status === "verified" } : null }));
      setSelected(new Set());
      setDetail((d) => (d && target.some((r) => r.id === d.id) ? { ...d, status, note, profile: d.profile ? { ...d.profile, verified: status === "verified" } : null } : d));
      toast.success(target.length > 1 ? `${toBn(target.length)} জনকে ${DONE[status]}` : `${label(target[0])}: ${DONE[status]}`);
      await logAudit(target.length > 1 ? "member-bulk-approve" : ACTION[status], target.length > 1 ? `${target.length} জন` : label(target[0]));
      void recountMembers().catch(() => undefined);
      void refreshPublic("/", "/students", ...target.slice(0, 5).map((r) => `/students/${r.id}`));
    } catch (e) {
      toast.error(explain(e).message);
    } finally {
      setBusy(null);
    }
  };

  const fixProfile = async (r: Row, fields: Partial<Pick<Profile, "name" | "bio" | "photoUrl">>, what: string) => {
    setBusy(r.id);
    try {
      await updateDoc(doc(dbClient(), "publicProfiles", r.id), { ...fields, updatedAt: serverTimestamp() });
      const next = { ...r, profile: r.profile ? { ...r.profile, ...fields } : null };
      patch([r.id], () => next);
      setDetail(next);
      setNameDraft(null);
      toast.success(what);
      await logAudit("member-edit", `${label(r)}: ${what}`);
      void refreshPublic("/students", `/students/${r.id}`);
    } catch (e) {
      toast.error(explain(e).message);
    } finally {
      setBusy(null);
    }
  };

  const wipe = async (r: Row) => {
    const ok = await confirm({
      title: `${label(r)}-এর তথ্য মুছবেন?`,
      description: "অ্যাকাউন্ট রেকর্ড আর প্রোফাইল মুছে যাবে। তাঁর লগইনটি Firebase-এ থেকে যাবে; লগইন করলে আবার নিবন্ধন সম্পূর্ণ করতে বলা হবে। পুরোপুরি সরাতে Firebase Console-এর Authentication অংশ থেকে ব্যবহারকারীটি মুছুন।",
      confirmLabel: "তথ্য মুছুন",
      tone: "danger",
    });
    if (!ok) return;
    setBusy(r.id);
    try {
      const db = dbClient();
      const batch = writeBatch(db);
      batch.delete(doc(db, "users", r.id));
      if (r.profile) batch.delete(doc(db, "publicProfiles", r.id));
      await batch.commit();
      data.setData((all) => all?.filter((x) => x.id !== r.id));
      setDetail(null);
      toast.success("তথ্য মুছে ফেলা হয়েছে");
      await logAudit("member-delete", label(r));
      void recountMembers().catch(() => undefined);
      void refreshPublic("/", "/students", `/students/${r.id}`);
    } catch (e) {
      toast.error(explain(e).message);
    } finally {
      setBusy(null);
    }
  };

  const toggle = (id: string) =>
    setSelected((s) => {
      const next = new Set(s);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  const pickable = tab === "pending" ? list : [];
  const allPicked = pickable.length > 0 && pickable.every((r) => selected.has(r.id));
  const chosen = rows.filter((r) => selected.has(r.id) && r.status === "pending");

  const actions = (r: Row) => {
    const b = busy === r.id;
    return (
      <>
        {r.status !== "verified" && (
          <Button size="sm" icon={Check} loading={b} disabled={!!busy && !b} onClick={() => change([r], "verified")}>
            অনুমোদন
          </Button>
        )}
        {r.status === "pending" && (
          <Button size="sm" variant="outline" icon={X} disabled={!!busy} onClick={() => setAsking({ rows: [r], status: "rejected" })}>
            প্রত্যাখ্যান
          </Button>
        )}
        {r.status === "verified" && (
          <Button size="sm" variant="outline" icon={Ban} disabled={!!busy} onClick={() => setAsking({ rows: [r], status: "suspended" })}>
            স্থগিত
          </Button>
        )}
        {(r.status === "verified" || r.status === "suspended" || r.status === "rejected") && (
          <Button size="sm" variant="ghost" icon={RotateCcw} disabled={!!busy} onClick={() => change([r], "pending")}>
            অপেক্ষায় ফেরান
          </Button>
        )}
      </>
    );
  };

  return (
    <div className="grid gap-5">
      <div>
        <h1 className="h1">সদস্য</h1>
        <p className="lead mt-1">নাম লেখানো সবাইকে এখানে দেখুন, যাচাই করে অনুমোদন দিন।</p>
      </div>

      <div className="grid gap-3">
        <Tabs
          label="অবস্থা অনুযায়ী"
          value={tab}
          onChange={(t) => {
            setTab(t);
            setSelected(new Set());
          }}
          items={[
            { value: "pending", label: "অপেক্ষায়", count: counts.pending },
            { value: "verified", label: "যাচাইকৃত", count: counts.verified },
            { value: "rejected", label: "প্রত্যাখ্যাত", count: counts.rejected },
            { value: "suspended", label: "স্থগিত", count: counts.suspended },
            { value: "all", label: "সবাই", count: counts.all },
          ]}
        />
        <div className="relative">
          <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-faint" aria-hidden />
          <Input type="search" value={q} onChange={(e) => setQ(e.target.value)} aria-label="সদস্য খুঁজুন" placeholder="নাম, ইমেইল, রোল বা স্কুল লিখুন" className="!pl-12" autoComplete="off" />
        </div>
      </div>

      {tab === "pending" && pickable.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-surface-2 px-4 py-2.5">
          <label className="flex items-center gap-3 font-semibold">
            <input type="checkbox" className="size-5 accent-brand" checked={allPicked} onChange={() => setSelected(allPicked ? new Set() : new Set(pickable.map((r) => r.id)))} />
            {allPicked ? "সবার নির্বাচন বাদ দিন" : `সবাইকে নির্বাচন করুন (${num(pickable.length)})`}
          </label>
          <Button size="sm" icon={CheckCheck} loading={busy === "bulk"} disabled={chosen.length === 0 || (!!busy && busy !== "bulk")} onClick={() => change(chosen, "verified")}>
            {chosen.length ? `${num(chosen.length)} জনকে অনুমোদন` : "নির্বাচিতদের অনুমোদন"}
          </Button>
        </div>
      )}

      {data.loading ? (
        <SkeletonList rows={5} rowClassName="h-20" />
      ) : data.error != null ? (
        <ErrorState hint error={data.error} onRetry={data.reload} />
      ) : list.length === 0 ? (
        <EmptyState icon={Users} title={q ? "কাউকে খুঁজে পাওয়া যায়নি" : tab === "pending" ? "অপেক্ষায় কেউ নেই" : "এই তালিকা ফাঁকা"}>
          {q ? "অন্য নাম বা ইমেইল দিয়ে খুঁজুন।" : tab === "pending" ? "কেউ নাম লেখালে এখানে দেখা যাবে।" : "এই অবস্থায় এখন কোনো সদস্য নেই।"}
        </EmptyState>
      ) : (
        <>
          <p className="text-sm text-muted" aria-live="polite">
            {num(list.length)} জন{list.length > shown.length && `, এখন ${num(shown.length)} জন দেখানো হচ্ছে`}
          </p>
          <ul className="grid gap-2.5">
            {shown.map((r) => {
              const p = r.profile;
              const s = ACCOUNT_STATUS[r.status];
              return (
                <li key={r.id} className="card flex flex-wrap items-center gap-x-4 gap-y-3 p-3.5">
                  {tab === "pending" && <input type="checkbox" className="size-5 accent-brand" aria-label={`${label(r)} নির্বাচন করুন`} checked={selected.has(r.id)} onChange={() => toggle(r.id)} />}
                  <button type="button" onClick={() => setDetail(r)} className="flex min-w-[14rem] flex-1 items-center gap-3 text-left">
                    <Avatar name={p?.name ?? r.email} src={p?.photoUrl} size={46} />
                    <span className="min-w-0">
                      <span className="block truncate font-bold">{p?.name ?? "প্রোফাইল নেই"}</span>
                      <span className="block truncate text-sm text-muted">{[p?.roll && `রোল ${toBn(p.roll)}`, p?.school, p?.district, p?.group].filter(Boolean).join(", ") || "তথ্য নেই"}</span>
                      <span className="flex gap-x-3 text-xs text-faint">
                        <span className="truncate">{r.email}</span>
                        <span className="shrink-0">{dhaka(r.createdAt)}</span>
                      </span>
                    </span>
                  </button>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={s.tone}>{s.label}</Badge>
                    {!p && <Badge tone="warn">প্রোফাইল নেই</Badge>}
                    {actions(r)}
                  </div>
                </li>
              );
            })}
          </ul>
          {list.length > shown.length && (
            <div className="text-center">
              <Button variant="outline" onClick={() => setMore({ sig, n: limit + PAGE })}>
                আরও {num(Math.min(PAGE, list.length - shown.length))} জন দেখান
              </Button>
            </div>
          )}
        </>
      )}

      <ReasonModal
        open={!!asking}
        busy={!!busy}
        title={asking?.status === "suspended" ? "সদস্যকে স্থগিত করবেন?" : "অনুরোধ প্রত্যাখ্যান করবেন?"}
        description="এই কারণটি সদস্য নিজের ড্যাশবোর্ডে দেখতে পাবেন।"
        confirmLabel={asking?.status === "suspended" ? "স্থগিত করুন" : "প্রত্যাখ্যান করুন"}
        onClose={() => setAsking(null)}
        onConfirm={async (reason) => {
          if (!asking) return;
          await change(asking.rows, asking.status, reason);
          setAsking(null);
        }}
      />

      <Modal
        open={!!detail}
        wide
        onClose={() => {
          setDetail(null);
          setNameDraft(null);
        }}
        title={detail ? label(detail) : ""}
        footer={
          detail && (
            <>
              <Button variant="ghost" icon={Trash2} disabled={!!busy} onClick={() => wipe(detail)}>
                তথ্য মুছুন
              </Button>
              <div className="flex-1" />
              {actions(detail)}
            </>
          )
        }
      >
        {detail && (
          <div className="grid gap-5">
            <div className="flex items-center gap-4">
              <Avatar name={detail.profile?.name ?? detail.email} src={detail.profile?.photoUrl} size={72} />
              <div className="min-w-0">
                <Badge tone={ACCOUNT_STATUS[detail.status].tone}>{ACCOUNT_STATUS[detail.status].label}</Badge>
                {detail.note && <p className="mt-1 text-sm text-muted">মন্তব্য: {detail.note}</p>}
              </div>
            </div>
            <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
              {(
                [
                  ["ইমেইল", detail.email],
                  ["রোল", detail.profile?.roll && toBn(detail.profile.roll)],
                  ["বিভাগ", detail.profile?.group],
                  ["পাসের সাল", detail.profile?.passingYear && toBn(detail.profile.passingYear)],
                  ["বিদ্যালয়", detail.profile?.school],
                  ["জেলা", detail.profile?.district],
                  ["বর্তমান প্রতিষ্ঠান", detail.profile?.college],
                  ["প্রোফাইল দেখা যায়", VISIBILITY.find((v) => v.value === detail.profile?.visibility)?.label],
                  ["নাম লিখিয়েছেন", dhaka(detail.createdAt, true)],
                ] as [string, string | undefined | false][]
              )
                .filter(([, v]) => v)
                .map(([k, v]) => (
                  <div key={k} className="min-w-0">
                    <dt className="text-xs text-faint">{k}</dt>
                    <dd className="break-words font-semibold">{v}</dd>
                  </div>
                ))}
            </dl>
            {detail.profile?.facebook && (
              <a href={detail.profile.facebook} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand underline-offset-4 hover:underline">
                ফেসবুক প্রোফাইল <ExternalLink className="size-3.5" aria-hidden />
              </a>
            )}
            {detail.profile?.bio && <p className="whitespace-pre-line rounded-2xl bg-surface-2 px-4 py-3 text-[0.95rem] text-muted">{detail.profile.bio}</p>}

            {detail.profile && (
              <div className="grid gap-3 rounded-2xl border border-line p-4">
                <p className="font-bold">সংশোধন</p>
                <Field label="নাম (বানান ভুল ঠিক করতে)">
                  <div className="flex gap-2">
                    <Input value={nameDraft ?? detail.profile.name} maxLength={80} onChange={(e) => setNameDraft(e.target.value)} />
                    <Button variant="outline" loading={busy === detail.id} disabled={nameDraft === null || nameDraft.trim().length < 2 || nameDraft.trim() === detail.profile.name} onClick={() => fixProfile(detail, { name: nameDraft!.trim() }, "নাম সংশোধন করা হয়েছে")}>
                      সংরক্ষণ
                    </Button>
                  </div>
                </Field>
                <div className="flex flex-wrap gap-2">
                  {detail.profile.photoUrl && (
                    <Button size="sm" variant="outline" disabled={!!busy} onClick={() => fixProfile(detail, { photoUrl: "" }, "প্রোফাইল ছবি সরানো হয়েছে")}>
                      প্রোফাইল ছবি সরান
                    </Button>
                  )}
                  {detail.profile.bio && (
                    <Button size="sm" variant="outline" disabled={!!busy} onClick={() => fixProfile(detail, { bio: "" }, "পরিচিতি মুছে ফেলা হয়েছে")}>
                      পরিচিতি মুছুন
                    </Button>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}

export default function MembersAdmin() {
  return (
    <RequirePerm perm="members">
      <Members />
    </RequirePerm>
  );
}
