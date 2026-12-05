import { CloudOff, RotateCw, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { explain } from "@/lib/errors";
import { Button } from "./Button";

/** What to show when there is nothing yet. It should say what the screen is for and offer the next step. */
export function EmptyState({ icon: Icon, title, children, action, className = "" }: { icon?: LucideIcon; title: string; children?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={`grid justify-items-center gap-3 rounded-card border border-dashed border-line-strong px-6 py-12 text-center ${className}`}>
      {Icon && (
        <span className="grid size-14 place-items-center rounded-2xl bg-brand-soft text-brand">
          <Icon className="size-7" aria-hidden />
        </span>
      )}
      <h3 className="text-lg font-bold">{title}</h3>
      {children && <p className="max-w-md text-muted">{children}</p>}
      {action && <div className="mt-1">{action}</div>}
    </div>
  );
}

/**
 * What to show when loading failed: a plain Bengali sentence, an optional hint for the site owner
 * (`hint` is meant for admin screens), and a retry button.
 */
export function ErrorState({ error, onRetry, hint = false, title, className = "" }: { error?: unknown; onRetry?: () => void; hint?: boolean; title?: string; className?: string }) {
  const e = explain(error);
  return (
    <div role="alert" className={`grid justify-items-center gap-3 rounded-card border border-bad/30 bg-bad-soft px-6 py-10 text-center ${className}`}>
      <span className="grid size-12 place-items-center rounded-2xl bg-surface text-bad">
        <CloudOff className="size-6" aria-hidden />
      </span>
      <h3 className="text-lg font-bold">{title ?? "তথ্য আনা যায়নি"}</h3>
      <p className="max-w-md text-muted">{e.message}</p>
      {hint && e.hint && <p className="max-w-md rounded-lg bg-surface px-3 py-2 text-sm text-muted">{e.hint}</p>}
      {onRetry && (
        <Button size="sm" variant="outline" icon={RotateCw} onClick={onRetry}>
          আবার চেষ্টা করুন
        </Button>
      )}
    </div>
  );
}
