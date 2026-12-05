"use client";
import { Bold, Heading2, Link2, List, Quote } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Textarea } from "@/components/ui/Field";
import Prose from "@/components/ui/Prose";
import { Tabs } from "@/components/ui/Tabs";
import { toBn } from "@/lib/format";
import { readingLabel } from "@/lib/reading";

type Edit = { value: string; start: number; end: number };

/**
 * The writing box shared by members and staff: a text area with a small formatting toolbar, a preview that renders
 * exactly what readers will see, and a word count. The error shows in both views so it is never hidden behind a tab.
 */
export default function BodyBox({ value, onChange, error, rows = 16 }: { value: string; onChange: (value: string) => void; error?: string; rows?: number }) {
  const box = useRef<HTMLTextAreaElement>(null);
  const [mode, setMode] = useState<"write" | "preview">("write");

  const apply = (transform: (v: string, start: number, end: number) => Edit) => {
    const el = box.current;
    if (!el) return;
    const r = transform(value, el.selectionStart, el.selectionEnd);
    onChange(r.value);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(r.start, r.end);
    });
  };
  const wrap = (before: string, after: string, placeholder: string) =>
    apply((v, s, e) => {
      const picked = v.slice(s, e) || placeholder;
      return { value: v.slice(0, s) + before + picked + after + v.slice(e), start: s + before.length, end: s + before.length + picked.length };
    });
  const prefixLines = (prefix: string) =>
    apply((v, s, e) => {
      const from = v.lastIndexOf("\n", s - 1) + 1;
      const lines = v.slice(from, e).split("\n");
      return { value: v.slice(0, from) + lines.map((l) => prefix + l).join("\n") + v.slice(e), start: s + prefix.length, end: e + prefix.length * lines.length };
    });

  const tools = [
    { label: "বড় শিরোনাম", icon: Heading2, run: () => prefixLines("## ") },
    { label: "মোটা অক্ষর", icon: Bold, run: () => wrap("**", "**", "মোটা লেখা") },
    { label: "তালিকা", icon: List, run: () => prefixLines("- ") },
    { label: "উদ্ধৃতি", icon: Quote, run: () => prefixLines("> ") },
    { label: "লিংক", icon: Link2, run: () => wrap("[", "](https://)", "লিংকের লেখা") },
  ];
  const words = value.trim().split(/\s+/).filter(Boolean).length;

  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="field-label">
          লেখা<span className="text-bad" aria-hidden="true"> *</span>
        </span>
        <Tabs
          label="লিখুন বা প্রিভিউ দেখুন"
          value={mode}
          onChange={setMode}
          items={[
            { value: "write", label: "লিখুন" },
            { value: "preview", label: "প্রিভিউ" },
          ]}
        />
      </div>
      {mode === "write" ? (
        <>
          <div className="flex flex-wrap gap-1" role="toolbar" aria-label="লেখার সরঞ্জাম">
            {tools.map(({ label, icon: Icon, run }) => (
              <Button key={label} size="sm" variant="ghost" icon={Icon} onClick={run}>
                {label}
              </Button>
            ))}
          </div>
          <Textarea ref={box} aria-label="লেখা" value={value} rows={rows} onChange={(e) => onChange(e.target.value)} invalid={!!error} className="font-[inherit] leading-[1.9]" />
        </>
      ) : (
        <div className="min-h-64 rounded-2xl border border-line px-5 py-4">{value.trim() ? <Prose text={value} /> : <p className="text-muted">এখনো কিছু লেখা হয়নি।</p>}</div>
      )}
      {error ? (
        <p className="field-error" role="alert">
          {error}
        </p>
      ) : (
        mode === "write" && <p className="field-hint">একটি ফাঁকা লাইন দিয়ে অনুচ্ছেদ আলাদা করুন। বড় শিরোনামের লাইন শুরু হয় ## দিয়ে।</p>
      )}
      <p className="text-sm text-faint">
        {toBn(words)} শব্দ{value.trim() && `, ${readingLabel(value)}`}
      </p>
    </div>
  );
}
