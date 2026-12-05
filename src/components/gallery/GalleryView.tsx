"use client";
import { ImagePlus, Images } from "lucide-react";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Callout } from "@/components/ui/Callout";
import { EmptyState } from "@/components/ui/EmptyState";
import { CATEGORIES } from "@/lib/constants";
import { num } from "@/lib/format";
import type { Photo } from "@/lib/types";
import Lightbox from "./Lightbox";

/** The photo wall: category chips on top, photos in columns below, a viewer when one is opened. */
export default function GalleryView({ photos, failed, limit }: { photos: Photo[]; failed: boolean; limit: number }) {
  const [category, setCategory] = useState("");
  const [open, setOpen] = useState<number | null>(null);

  const counts = useMemo(() => Object.fromEntries(CATEGORIES.map((c) => [c, photos.filter((p) => p.category === c).length])), [photos]);
  const visible = useMemo(() => (category ? photos.filter((p) => p.category === category) : photos), [photos, category]);

  if (photos.length === 0) {
    return failed ? (
      <Callout tone="warn" title="ছবি এখন আনা যাচ্ছে না">
        সংযোগে সমস্যা হচ্ছে। কিছুক্ষণ পরে পাতাটি আবার খুলুন।
      </Callout>
    ) : (
      <EmptyState icon={Images} title="গ্যালারি এখনো ফাঁকা" action={<Button href="/dashboard/photos" icon={ImagePlus}>প্রথম ছবিটি পাঠান</Button>}>
        স্কুলের দিন, বন্ধুদের আড্ডা কিংবা ব্যাচের অনুষ্ঠানের ছবি পাঠান। অ্যাডমিন দেখে প্রকাশ করলে এখানে সবাই দেখতে পাবে।
      </EmptyState>
    );
  }

  return (
    <div className="grid gap-6">
      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:flex-wrap md:px-0" role="group" aria-label="বিভাগ">
        <button type="button" className="chip" aria-pressed={!category} onClick={() => setCategory("")}>
          সব ছবি <span className="text-xs opacity-70">{num(photos.length)}</span>
        </button>
        {CATEGORIES.filter((c) => counts[c] > 0).map((c) => (
          <button key={c} type="button" className="chip" aria-pressed={category === c} onClick={() => setCategory(category === c ? "" : c)}>
            {c} <span className="text-xs opacity-70">{num(counts[c])}</span>
          </button>
        ))}
      </div>

      <div className="masonry">
        {visible.map((p, i) => (
          <button key={p.id} type="button" onClick={() => setOpen(i)} aria-label={p.caption ? `ছবি খুলুন: ${p.caption}` : "ছবি খুলুন"} className="group block w-full overflow-hidden rounded-2xl bg-surface-2">
            <img
              src={p.thumb ?? p.url}
              alt={p.caption || "ব্যাচের স্মৃতির ছবি"}
              width={p.w}
              height={p.h}
              loading="lazy"
              decoding="async"
              style={p.w && p.h ? { aspectRatio: `${p.w} / ${p.h}` } : undefined}
              className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
            />
          </button>
        ))}
      </div>

      {photos.length >= limit && <p className="text-center text-sm text-muted">সর্বশেষ {num(limit)}টি ছবি দেখানো হচ্ছে।</p>}
      {open !== null && <Lightbox photos={visible} index={Math.min(open, visible.length - 1)} onIndex={setOpen} onClose={() => setOpen(null)} />}
    </div>
  );
}
