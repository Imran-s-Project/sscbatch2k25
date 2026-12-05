"use client";
import { Lock, PencilLine, Search, Users, X } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Callout } from "@/components/ui/Callout";
import { EmptyState } from "@/components/ui/EmptyState";
import { Field, Input, Select } from "@/components/ui/Field";
import { GROUPS } from "@/lib/constants";
import { useAuth } from "@/lib/auth-context";
import { fromBn, num, rollValue, sl, toBn } from "@/lib/format";
import type { DirectoryEntry } from "@/lib/types";
import { useAsync } from "@/lib/use-async";

const PAGE = 30;
type Sort = "roll" | "name" | "new";
const SORTS: { value: Sort; label: string }[] = [
  { value: "roll", label: "রোল অনুযায়ী" },
  { value: "name", label: "নামের ক্রমে" },
  { value: "new", label: "নতুন নাম আগে" },
];

// Plain code-point comparison: Bengali letters are laid out alphabetically in Unicode, and unlike localeCompare it gives
// the same order on the server and in every browser, so the first render never differs from the server's.
const byName = (a: DirectoryEntry, b: DirectoryEntry) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
const norm = (s: string | undefined) => fromBn(s ?? "").toLowerCase();

const SORTERS: Record<Sort, (a: DirectoryEntry, b: DirectoryEntry) => number> = {
  roll: (a, b) => rollValue(a.roll) - rollValue(b.roll) || byName(a, b),
  name: byName,
  new: (a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? "") || byName(a, b),
};

const subline = (e: DirectoryEntry) => [e.school, e.district, e.group].filter(Boolean).join(", ");

/**
 * The student register: search, filter by group and district, sort, and page through the list 30 names at a time.
 * Public profiles come from the server page; a verified member also sees the profiles shared "with members only".
 */
export default function StudentDirectory({ entries, failed }: { entries: DirectoryEntry[]; failed: boolean }) {
  const auth = useAuth();
  const [q, setQ] = useState("");
  const [group, setGroup] = useState("");
  const [district, setDistrict] = useState("");
  const [sort, setSort] = useState<Sort>("roll");
  const [more, setMore] = useState({ sig: "", n: PAGE });

  const shared = useAsync(
    async () => {
      const { listDocs } = await import("@/lib/db");
      const rows = await listDocs<DirectoryEntry>("publicProfiles", { where: [["verified", "==", true], ["visibility", "==", "members"]], orderBy: ["name", "asc"], limit: 500 });
      return rows.map(({ id, name, roll, school, district: d, group: g, passingYear, photoUrl, visibility, createdAt }): DirectoryEntry => ({ id, name, roll, school, district: d, group: g, passingYear, photoUrl, visibility, createdAt }));
    },
    `members-only:${auth.user?.uid ?? ""}`,
    auth.isMember,
  );

  const all = useMemo(() => {
    const seen = new Set<string>();
    return [...entries, ...(shared.data ?? [])].filter((e) => !seen.has(e.id) && !!seen.add(e.id));
  }, [entries, shared.data]);

  const districts = useMemo(() => [...new Set(all.map((e) => e.district).filter((d): d is string => !!d))].sort((a, b) => (a < b ? -1 : 1)), [all]);
  const groupCount = useMemo(() => Object.fromEntries(GROUPS.map((g) => [g, all.filter((e) => e.group === g).length])), [all]);

  const list = useMemo(() => {
    const tokens = norm(q).split(/\s+/).filter(Boolean);
    return all
      .filter((e) => (!group || e.group === group) && (!district || e.district === district))
      .filter((e) => {
        if (!tokens.length) return true;
        const hay = norm([e.name, e.roll, e.school, e.district, e.group].filter(Boolean).join(" "));
        return tokens.every((t) => hay.includes(t));
      })
      .sort(SORTERS[sort]);
  }, [all, q, group, district, sort]);

  const sig = `${q}|${group}|${district}|${sort}`;
  const limit = more.sig === sig ? more.n : PAGE;
  const shown = list.slice(0, limit);
  const filtering = !!(q || group || district);
  const clear = () => {
    setQ("");
    setGroup("");
    setDistrict("");
  };

  return (
    <div className="grid gap-5">
      <div className="card card-pad grid gap-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-faint" aria-hidden />
          <Input type="search" value={q} onChange={(e) => setQ(e.target.value)} aria-label="শিক্ষার্থী খুঁজুন" placeholder="নাম, রোল, স্কুল বা জেলা লিখুন" className="!pl-12" autoComplete="off" />
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="গ্রুপ বেছে নিন">
          <button type="button" className="chip" aria-pressed={!group} onClick={() => setGroup("")}>
            সবাই <span className="text-xs opacity-70">{num(all.length)}</span>
          </button>
          {GROUPS.filter((g) => groupCount[g] > 0).map((g) => (
            <button key={g} type="button" className="chip" aria-pressed={group === g} onClick={() => setGroup(group === g ? "" : g)}>
              {g} <span className="text-xs opacity-70">{num(groupCount[g])}</span>
            </button>
          ))}
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="জেলা">
            <Select value={district} onChange={(e) => setDistrict(e.target.value)}>
              <option value="">সব জেলা</option>
              {districts.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="সাজানো">
            <Select value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
              {SORTS.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </Select>
          </Field>
        </div>
      </div>

      {failed && entries.length === 0 && (
        <Callout tone="warn" title="তালিকা এখন আনা যাচ্ছে না">
          সংযোগে সমস্যা হচ্ছে। কিছুক্ষণ পরে পাতাটি আবার খুলুন।
        </Callout>
      )}
      {shared.error != null && (
        <Callout tone="warn" title="সদস্যদের জন্য খোলা প্রোফাইল আনা যায়নি" action={<Button size="sm" variant="outline" onClick={shared.reload}>আবার চেষ্টা করুন</Button>}>
          যে প্রোফাইলগুলো সবার জন্য খোলা, সেগুলো নিচে দেখানো হচ্ছে।
        </Callout>
      )}

      {all.length === 0 && !failed ? (
        <EmptyState icon={Users} title="তালিকা এখনো ফাঁকা" action={<Button href="/register" icon={PencilLine}>নাম লেখান</Button>}>
          ব্যাচের প্রথম নামটি আপনার হতে পারে। নাম লেখান, অ্যাডমিন যাচাই করলে এখানে দেখা যাবে।
        </EmptyState>
      ) : all.length > 0 && list.length === 0 ? (
        <EmptyState icon={Search} title="কাউকে খুঁজে পাওয়া যায়নি" action={<Button variant="outline" icon={X} onClick={clear}>ফিল্টার মুছুন</Button>}>
          অন্য বানানে লিখে দেখুন, কিংবা রোল নম্বর দিয়ে খুঁজুন।
        </EmptyState>
      ) : (
        all.length > 0 && (
          <>
            <p aria-live="polite" className="text-sm text-muted">
              {filtering ? `${num(list.length)} জনকে পাওয়া গেছে` : `মোট ${num(list.length)} জন`}
              {list.length > shown.length && `, এখন ${num(shown.length)} জন দেখানো হচ্ছে`}
              {auth.isMember && shared.loading && " (সদস্যদের জন্য খোলা প্রোফাইল আনা হচ্ছে…)"}
            </p>
            <div className="register">
              {shown.map((e, i) => (
                <Link key={e.id} href={`/students/${e.id}`} className="register-row">
                  <span className="register-sl">{sl(i + 1)}</span>
                  <span className="flex min-w-0 items-center gap-3">
                    <Avatar name={e.name} src={e.photoUrl} size={40} />
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{e.name}</span>
                      <span className="block truncate text-sm text-muted">{subline(e)}</span>
                    </span>
                  </span>
                  <span className="flex flex-col items-end gap-1 text-sm text-faint">
                    {e.roll && <span>রোল {toBn(e.roll)}</span>}
                    {e.visibility === "members" && (
                      <Badge icon={Lock} className="!py-0 text-xs">
                        সদস্যদের জন্য
                      </Badge>
                    )}
                  </span>
                </Link>
              ))}
            </div>
            {list.length > shown.length && (
              <div className="text-center">
                <Button variant="outline" onClick={() => setMore({ sig, n: limit + PAGE })}>
                  আরও {num(Math.min(PAGE, list.length - shown.length))} জন দেখান
                </Button>
              </div>
            )}
          </>
        )
      )}

      {!auth.loading && !auth.isMember && (
        <p className="text-center text-sm text-muted">
          কিছু শিক্ষার্থী নিজেদের প্রোফাইল শুধু যাচাইকৃত সদস্যদের জন্য রেখেছেন।{" "}
          {auth.signedIn ? "আপনার অ্যাকাউন্ট যাচাই হলে সেগুলোও দেখতে পাবেন।" : (
            <>
              <Link href="/login?next=/students" className="font-semibold text-brand underline underline-offset-4">
                লগইন করলে
              </Link>{" "}
              সেগুলোও দেখা যাবে।
            </>
          )}
        </p>
      )}
    </div>
  );
}
