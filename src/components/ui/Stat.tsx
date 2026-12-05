import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import type { Tone } from "@/lib/types";

const TONES: Record<Tone, string> = {
  neutral: "bg-surface-2 text-muted",
  brand: "bg-brand-soft text-brand",
  ok: "bg-ok-soft text-ok",
  warn: "bg-warn-soft text-warn",
  bad: "bg-bad-soft text-bad",
};

/** A number with a label and an icon. With `href` the whole tile is a link (used for the admin queues). */
export function Stat({ label, value, icon: Icon, tone = "brand", href, note, stacked = false }: { label: string; value: string; icon: LucideIcon; tone?: Tone; href?: string; note?: string; stacked?: boolean }) {
  const body = (
    <>
      <span className={`grid size-11 shrink-0 place-items-center rounded-xl ${TONES[tone]}`}>
        <Icon className="size-5" aria-hidden />
      </span>
      <span className="min-w-0">
        <span className="block text-2xl font-extrabold leading-tight tabular-nums">{value}</span>
        <span className="block text-sm leading-snug text-muted">{label}</span>
        {note && <span className="block truncate text-xs text-faint">{note}</span>}
      </span>
    </>
  );
  // `stacked` puts the icon above the number on a phone, so two tiles fit side by side.
  const cls = `card flex p-4 ${stacked ? "flex-col items-start gap-2.5 sm:flex-row sm:items-center sm:gap-3.5" : "items-center gap-3.5"}`;
  return href ? (
    <Link href={href} className={`${cls} card-hover`}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}
