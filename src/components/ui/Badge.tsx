import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import type { Tone } from "@/lib/types";

/** A small status pill. Tone carries meaning: ok = done/verified, warn = waiting, bad = refused/problem. */
export function Badge({ tone = "neutral", icon: Icon, children, className = "" }: { tone?: Tone; icon?: LucideIcon; children: ReactNode; className?: string }) {
  return (
    <span className={`badge ${tone === "neutral" ? "" : `badge-${tone}`} ${className}`.trim()}>
      {Icon && <Icon className="size-3.5" aria-hidden />}
      {children}
    </span>
  );
}
