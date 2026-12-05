"use client";
import { Plus, Search, Trash2, UserCog } from "lucide-react";
import { deleteDoc, doc, serverTimestamp, setDoc } from "firebase/firestore";
import { useMemo, useState } from "react";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Callout } from "@/components/ui/Callout";
import { useConfirm } from "@/components/ui/Confirm";
import { EmptyState, ErrorState } from "@/components/ui/EmptyState";
import { Field, Input, Select } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { SkeletonList } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";
import { myUid } from "@/lib/admin";
import { ROLE_LABEL } from "@/lib/constants";
import { listDocs, logAudit } from "@/lib/db";
import { explain } from "@/lib/errors";
import { dbClient } from "@/lib/firebase";
import { fromBn, timeAgo } from "@/lib/format";
import { PERMS, ROLES, type Perm } from "@/lib/roles";
import type { Account, Profile, Role, RoleDoc } from "@/lib/types";
import { useAsync } from "@/lib/use-async";
import RequirePerm from "./RequirePerm";

const AREAS: [Perm, string][] = [
  ["members", "সদস্য অনুমোদন"],
  ["roles", "ভূমিকা দেওয়া"],
  ["gallery", "গ্যালারি"],
  ["blog", "ব্লগ"],
  ["events", "ইভেন্ট"],
  ["notices", "নোটিশ"],
  ["messages", "যোগাযোগের বার্তা"],
  ["settings", "সাইট সেটিংস"],
  ["audit", "কার্যলগ দেখা"],
];

type Person = { id: string; name: string; email: string; photoUrl?: string };

function Roles() {
  const toast = useToast();
  const confirm = useConfirm();
  const [adding, setAdding] = useState(false);
  const [q, setQ] = useState("");
  const [picked, setPicked] = useState<Person | null>(null);
  const [role, setRole] = useState<Role>("moderator");
  const [busy, setBusy] = useState(false);

  const roles = useAsync(() => listDocs<RoleDoc>("roles", { limit: 200 }), "admin-roles");
  const people = useAsync<Person[]>(
    async () => {
      const [users, profiles] = await Promise.all([listDocs<Account>("users", { limit: 1000 }), listDocs<Profile>("publicProfiles", { limit: 1000 })]);
      const byId = new Map(profiles.map((p) => [p.id, p]));
      return users.map((u) => ({ id: u.id, email: u.email ?? "", name: byId.get(u.id)?.name ?? u.email ?? u.id, photoUrl: byId.get(u.id)?.photoUrl }));
    },
    "admin-roles-people",
    adding,
  );

  const staff = roles.data ?? [];
  const me = myUid();
  const superAdmins = staff.filter((r) => r.role === "superAdmin").length;
  const found = useMemo(() => {
    const tokens = fromBn(q).toLowerCase().split(/\s+/).filter(Boolean);
    if (!tokens.length) return [];
    return (people.data ?? []).filter((p) => tokens.every((t) => fromBn(`${p.name} ${p.email}`).toLowerCase().includes(t))).slice(0, 8);
  }, [people.data, q]);

  const guard = (r: RoleDoc, next: Role | null) => {
    if (r.id === me) return "নিজের ভূমিকা এখান থেকে বদলানো যায় না। এতে নিজেই আটকে যেতে পারেন।";
    if (r.role === "superAdmin" && next !== "superAdmin" && superAdmins <= 1) return "শেষ সুপার অ্যাডমিনকে সরানো যায় না।";
    return null;
  };

  const write = async (id: string, next: Role, who: Pick<Person, "name" | "email">) => {
    await setDoc(doc(dbClient(), "roles", id), { role: next, email: who.email.slice(0, 200), name: who.name.slice(0, 80), updatedAt: serverTimestamp(), updatedBy: me });
  };

  const assign = async () => {
    if (!picked || busy) return;
    setBusy(true);
    try {
      await write(picked.id, role, picked);
      roles.setData((all) => [{ id: picked.id, role, email: picked.email, name: picked.name, updatedAt: new Date().toISOString() }, ...(all ?? []).filter((r) => r.id !== picked.id)]);
      toast.success(`${picked.name}: ${ROLE_LABEL[role]} করা হয়েছে`);
      await logAudit("role-set", `${picked.name}: ${ROLE_LABEL[role]}`);
      setAdding(false);
      setPicked(null);
      setQ("");
    } catch (e) {
      toast.error(explain(e).message);
    } finally {
      setBusy(false);
    }
  };

  const change = async (r: RoleDoc, next: Role) => {
    const blocked = guard(r, next);
    if (blocked) return toast.error(blocked);
    try {
      await write(r.id, next, { name: r.name ?? "", email: r.email ?? "" });
      roles.setData((all) => all?.map((x) => (x.id === r.id ? { ...x, role: next } : x)));
      toast.success("ভূমিকা বদলানো হয়েছে");
      await logAudit("role-set", `${r.name || r.email || r.id}: ${ROLE_LABEL[next]}`);
    } catch (e) {
      toast.error(explain(e).message);
    }
  };

  const remove = async (r: RoleDoc) => {
    const blocked = guard(r, null);
    if (blocked) return toast.error(blocked);
    if (!(await confirm({ title: `${r.name || r.email || "এই ব্যক্তির"} ভূমিকা সরাবেন?`, description: "তিনি আর অ্যাডমিন প্যানেলে ঢুকতে পারবেন না। সাধারণ সদস্য হিসেবে থেকে যাবেন।", confirmLabel: "ভূমিকা সরান", tone: "danger" }))) return;
    try {
      await deleteDoc(doc(dbClient(), "roles", r.id));
      roles.setData((all) => all?.filter((x) => x.id !== r.id));
      toast.success("ভূমিকা সরানো হয়েছে");
      await logAudit("role-remove", r.name || r.email || r.id);
    } catch (e) {
      toast.error(explain(e).message);
    }
  };

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="h1">ভূমিকা</h1>
          <p className="lead mt-1">কে কোন অংশ চালাতে পারবেন, এখান থেকে ঠিক করুন।</p>
        </div>
        <Button icon={Plus} onClick={() => setAdding(true)}>
          ভূমিকা দিন
        </Button>
      </div>

      {roles.loading ? (
        <SkeletonList rows={3} />
      ) : roles.error != null ? (
        <ErrorState hint error={roles.error} onRetry={roles.reload} />
      ) : staff.length === 0 ? (
        <EmptyState icon={UserCog} title="কারও ভূমিকা নেই">
          উপরের বোতামে চেপে সদস্যদের মধ্য থেকে কাউকে ভূমিকা দিন।
        </EmptyState>
      ) : (
        <ul className="grid gap-2.5">
          {staff.map((r) => (
            <li key={r.id} className="card flex flex-wrap items-center gap-x-4 gap-y-3 p-3.5">
              <Avatar name={r.name || r.email} size={44} />
              {/* The 10rem floor makes the menu and the remove button drop to a second line on a phone, so the name stays readable. */}
              <div className="min-w-[10rem] flex-1">
                <p className="truncate font-bold">
                  {r.name || "নামহীন"} {r.id === me && <Badge tone="brand">আপনি</Badge>}
                </p>
                <p className="truncate text-sm text-muted">{r.email}</p>
                {r.updatedAt && <p className="text-xs text-faint">{timeAgo(r.updatedAt)} নির্ধারিত</p>}
              </div>
              <Select aria-label={`${r.name || r.email}-এর ভূমিকা`} value={r.role} onChange={(e) => change(r, e.target.value as Role)} className="!w-auto min-w-44" disabled={r.id === me}>
                {ROLES.map((x) => (
                  <option key={x} value={x}>
                    {ROLE_LABEL[x]}
                  </option>
                ))}
              </Select>
              <Button size="sm" variant="ghost" icon={Trash2} disabled={r.id === me} onClick={() => remove(r)}>
                সরান
              </Button>
            </li>
          ))}
        </ul>
      )}

      <section aria-labelledby="matrix" className="card card-pad">
        <h2 id="matrix" className="h2">
          কোন ভূমিকা কী করতে পারে
        </h2>
        <div className="mt-3 overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>অংশ</th>
                {ROLES.map((r) => (
                  <th key={r}>{ROLE_LABEL[r]}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {AREAS.map(([perm, label]) => (
                <tr key={perm}>
                  <td className="font-semibold">{label}</td>
                  {ROLES.map((r) => (
                    <td key={r} className={(PERMS[perm] as readonly string[]).includes(r) ? "font-bold text-ok" : "text-faint"}>
                      {(PERMS[perm] as readonly string[]).includes(r) ? "হ্যাঁ" : "—"}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-sm text-muted">এই তালিকা ডাটাবেসের নিয়মেও একই রকম বসানো আছে, তাই অ্যাডমিন প্যানেলের বাইরে থেকে কেউ এটি এড়াতে পারে না।</p>
      </section>

      <Modal
        open={adding}
        onClose={() => {
          setAdding(false);
          setPicked(null);
          setQ("");
        }}
        title="ভূমিকা দিন"
        footer={
          <>
            <Button variant="ghost" onClick={() => setAdding(false)}>
              বাতিল
            </Button>
            <Button loading={busy} disabled={!picked} onClick={assign}>
              ভূমিকা দিন
            </Button>
          </>
        }
      >
        <div className="grid gap-4">
          {!picked ? (
            <>
              <div className="relative">
                <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-faint" aria-hidden />
                <Input type="search" autoFocus value={q} onChange={(e) => setQ(e.target.value)} aria-label="সদস্য খুঁজুন" placeholder="নাম বা ইমেইল লিখুন" className="!pl-12" autoComplete="off" />
              </div>
              {people.loading && <p className="text-sm text-muted">সদস্যদের তালিকা আনা হচ্ছে…</p>}
              {people.error != null && <Callout tone="bad">তালিকা আনা যায়নি।</Callout>}
              {q && !people.loading && found.length === 0 && <p className="text-sm text-muted">কাউকে পাওয়া যায়নি। তাঁকে আগে নাম লেখাতে বলুন।</p>}
              <ul className="grid gap-1">
                {found.map((p) => (
                  <li key={p.id}>
                    <button type="button" onClick={() => setPicked(p)} className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left hover:bg-surface-2">
                      <Avatar name={p.name} src={p.photoUrl} size={36} />
                      <span className="min-w-0">
                        <span className="block truncate font-semibold">{p.name}</span>
                        <span className="block truncate text-sm text-muted">{p.email}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <>
              <div className="flex items-center gap-3 rounded-2xl bg-surface-2 px-4 py-3">
                <Avatar name={picked.name} src={picked.photoUrl} size={44} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold">{picked.name}</p>
                  <p className="truncate text-sm text-muted">{picked.email}</p>
                </div>
                <Button size="sm" variant="ghost" onClick={() => setPicked(null)}>
                  বদলান
                </Button>
              </div>
              <Field label="ভূমিকা">
                <Select value={role} onChange={(e) => setRole(e.target.value as Role)}>
                  {ROLES.map((x) => (
                    <option key={x} value={x}>
                      {ROLE_LABEL[x]}
                    </option>
                  ))}
                </Select>
              </Field>
              <p className="text-sm text-muted">
                এই ভূমিকায় চালাতে পারবেন: {AREAS.filter(([perm]) => (PERMS[perm] as readonly string[]).includes(role))
                  .map(([, l]) => l)
                  .join(", ")}।
              </p>
            </>
          )}
        </div>
      </Modal>
    </div>
  );
}

export default function RolesAdmin() {
  return (
    <RequirePerm perm="roles">
      <Roles />
    </RequirePerm>
  );
}
