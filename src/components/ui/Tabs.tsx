"use client";
import type { KeyboardEvent } from "react";
import { toBn } from "@/lib/format";

export type TabItem<T extends string> = { value: T; label: string; count?: number };

/** Pill tabs. Arrow keys move between them, as people expect from tabs. */
export function Tabs<T extends string>({ value, onChange, items, label }: { value: T; onChange: (value: T) => void; items: TabItem<T>[]; label?: string }) {
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    const i = items.findIndex((t) => t.value === value);
    const next = items[(i + (e.key === "ArrowRight" ? 1 : -1) + items.length) % items.length];
    onChange(next.value);
    (e.currentTarget.querySelectorAll<HTMLElement>('[role="tab"]')[items.indexOf(next)])?.focus();
  };
  return (
    <div className="tabs" role="tablist" aria-label={label} onKeyDown={onKey}>
      {items.map((t) => (
        <button key={t.value} type="button" role="tab" aria-selected={t.value === value} tabIndex={t.value === value ? 0 : -1} className="tab" onClick={() => onChange(t.value)}>
          {t.label}
          {t.count !== undefined && <span className="tab-count">{toBn(t.count)}</span>}
        </button>
      ))}
    </div>
  );
}
