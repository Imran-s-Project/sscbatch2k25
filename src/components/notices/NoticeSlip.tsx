import { Pin } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { dhaka } from "@/lib/format";
import type { Notice } from "@/lib/types";

/** One notice as a slip pinned to the board. `compact` clips the text and links to the full notice (used on the home page). */
export default function NoticeSlip({ notice: n, compact = false }: { notice: Notice; compact?: boolean }) {
  const title = <span className="text-lg font-bold leading-snug">{n.title}</span>;
  return (
    <article id={`notice-${n.id}`} className={`slip scroll-mt-24 ${n.pinned ? "slip-pinned" : ""}`}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <h3>{compact ? <Link href={`/notices#notice-${n.id}`} className="hover:text-brand">{title}</Link> : title}</h3>
        {n.pinned && (
          <Badge tone="warn" icon={Pin}>
            পিন করা
          </Badge>
        )}
      </div>
      {n.publishedAt && (
        <p className="mt-0.5 text-sm text-faint">
          <time dateTime={n.publishedAt}>{dhaka(n.publishedAt)}</time>
          {n.expiresAt && !compact && <span className="ml-3">মেয়াদ {dhaka(n.expiresAt)} পর্যন্ত</span>}
        </p>
      )}
      {n.body && <p className={`mt-2 text-muted ${compact ? "line-clamp-3" : "whitespace-pre-line"}`}>{n.body}</p>}
    </article>
  );
}
