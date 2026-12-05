"use client";
import { ScrollText, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";
import { EmptyState, ErrorState } from "@/components/ui/EmptyState";
import { Input } from "@/components/ui/Field";
import { SkeletonList } from "@/components/ui/Skeleton";
import { AUDIT_LABELS } from "@/lib/admin";
import { listDocs } from "@/lib/db";
import { dhaka, fromBn, num } from "@/lib/format";
import type { AuditLog } from "@/lib/types";
import { useAsync } from "@/lib/use-async";
import RequirePerm from "./RequirePerm";

const PAGE = 50;
const label = (action: string) => AUDIT_LABELS[action] ?? action;

function Audit() {
  const [q, setQ] = useState("");
  const [more, setMore] = useState({ sig: "", n: PAGE });
  const data = useAsync(() => listDocs<AuditLog>("adminAuditLogs", { orderBy: ["at", "desc"], limit: 300 }), "admin-audit");

  const list = useMemo(() => {
    const tokens = fromBn(q).toLowerCase().split(/\s+/).filter(Boolean);
    return (data.data ?? []).filter((l) => {
      if (!tokens.length) return true;
      const hay = fromBn(`${l.adminName ?? ""} ${label(l.action)} ${l.target}`).toLowerCase();
      return tokens.every((t) => hay.includes(t));
    });
  }, [data.data, q]);

  const limit = more.sig === q ? more.n : PAGE;
  const shown = list.slice(0, limit);

  return (
    <div className="grid gap-5">
      <div>
        <h1 className="h1">কার্যকলাপের খাতা</h1>
        <p className="lead mt-1">কে কখন কী করেছেন তার তালিকা। এটি শুধু পড়া যায়, কেউ বদলাতে বা মুছতে পারে না।</p>
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-faint" aria-hidden />
        <Input type="search" value={q} onChange={(e) => setQ(e.target.value)} aria-label="খাতায় খুঁজুন" placeholder="নাম, কাজ বা বিষয় লিখে খুঁজুন" className="!pl-12" autoComplete="off" />
      </div>

      {data.loading ? (
        <SkeletonList rows={6} rowClassName="h-16" />
      ) : data.error != null ? (
        <ErrorState hint error={data.error} onRetry={data.reload} />
      ) : list.length === 0 ? (
        <EmptyState icon={ScrollText} title={q ? "কিছু পাওয়া যায়নি" : "এখনো কিছু লেখা হয়নি"}>
          {q ? "অন্য শব্দ দিয়ে খুঁজে দেখুন।" : "অ্যাডমিনরা কোনো কাজ করলে এখানে জমা হবে।"}
        </EmptyState>
      ) : (
        <>
          <p className="text-sm text-muted" aria-live="polite">
            {num(list.length)}টি এন্ট্রি{(data.data?.length ?? 0) >= 300 && !q && ", সবচেয়ে নতুন ৩০০টি"}
          </p>
          <ul className="card divide-y divide-line">
            {shown.map((l) => (
              <li key={l.id} className="grid gap-x-5 gap-y-1 px-4 py-3 sm:grid-cols-[11rem_9rem_1fr]">
                <time dateTime={l.at} className="text-sm text-faint">
                  {dhaka(l.at, true)}
                </time>
                <span className="truncate text-sm font-semibold">{l.adminName || "অজানা"}</span>
                <p className="min-w-0">
                  <span className="font-bold">{label(l.action)}</span>
                  {l.target && <span className="ml-2 break-words text-muted">{l.target}</span>}
                </p>
              </li>
            ))}
          </ul>
          {list.length > shown.length && (
            <div className="text-center">
              <Button variant="outline" onClick={() => setMore({ sig: q, n: limit + PAGE })}>
                আরও {num(Math.min(PAGE, list.length - shown.length))}টি দেখান
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default function AuditAdmin() {
  return (
    <RequirePerm perm="audit">
      <Audit />
    </RequirePerm>
  );
}
