import { AlertTriangle, CheckCircle2, Info, XCircle } from "lucide-react";
import type { ReactNode } from "react";

const TONES = {
  info: { box: "bg-brand-soft", icon: Info, color: "text-brand" },
  ok: { box: "bg-ok-soft", icon: CheckCircle2, color: "text-ok" },
  warn: { box: "bg-warn-soft", icon: AlertTriangle, color: "text-warn" },
  bad: { box: "bg-bad-soft", icon: XCircle, color: "text-bad" },
} as const;

/**
 * A short note that sits inside a page: something to know, something that worked, something to fix.
 * Tone carries the meaning (and the icon repeats it, so colour is never the only signal).
 */
export function Callout({
  tone = "info",
  title,
  children,
  action,
  className = "",
}: {
  tone?: keyof typeof TONES;
  title?: string;
  children?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  const t = TONES[tone];
  const Icon = t.icon;
  return (
    <div role={tone === "bad" ? "alert" : "status"} className={`flex gap-3 rounded-2xl border border-line px-4 py-3.5 ${t.box} ${className}`}>
      <Icon className={`mt-0.5 size-5 shrink-0 ${t.color}`} aria-hidden />
      <div className="min-w-0 flex-1">
        {title && <p className="font-bold">{title}</p>}
        {children && <div className={`text-[0.95rem] ${title ? "mt-0.5 text-muted" : ""}`}>{children}</div>}
        {action && <div className="mt-2.5 flex flex-wrap gap-2">{action}</div>}
      </div>
    </div>
  );
}
