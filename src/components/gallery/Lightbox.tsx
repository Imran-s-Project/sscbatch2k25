"use client";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { dhaka, toBn } from "@/lib/format";
import type { Photo } from "@/lib/types";

const FOCUSABLE = "button:not(:disabled), a[href]";
const round = "grid size-11 place-items-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20 focus-visible:outline-white";

/**
 * A full-screen photo viewer: arrows or swipe for the next photo, Escape to close, focus kept inside while open,
 * and the neighbouring photos are fetched in advance so paging feels instant.
 * (Its backdrop is a deliberate near-black in both themes: photos are judged against dark.)
 */
export default function Lightbox({ photos, index, onIndex, onClose }: { photos: Photo[]; index: number; onIndex: (i: number) => void; onClose: () => void }) {
  const root = useRef<HTMLDivElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const touchX = useRef<number | null>(null);
  const count = photos.length;
  const photo = photos[index];

  const go = (step: number) => onIndex((index + step + count) % count);
  const latest = useRef({ go, onClose });
  latest.current = { go, onClose };

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeBtn.current?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") latest.current.onClose();
      else if (e.key === "ArrowLeft") latest.current.go(-1);
      else if (e.key === "ArrowRight") latest.current.go(1);
      else if (e.key === "Tab" && root.current) {
        const items = [...root.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
        if (!items.length) return;
        const first = items[0];
        const last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      before?.focus?.();
    };
  }, []);

  // Fetch the neighbours in advance.
  useEffect(() => {
    for (const step of [1, -1]) {
      const next = photos[(index + step + count) % count];
      if (next && next !== photo) new Image().src = next.url;
    }
  }, [index, photos, count, photo]);

  if (!photo) return null;
  const meta = [photo.ownerName ? `তুলেছেন ${photo.ownerName}` : "", photo.credit ? `ছবি: ${photo.credit}` : ""].filter(Boolean);

  return (
    <div
      ref={root}
      role="dialog"
      aria-modal="true"
      aria-label="ছবি দেখুন"
      className="fixed inset-0 z-[150] flex flex-col"
      style={{ background: "rgb(6 9 26 / 0.95)", animation: "fade 0.2s ease-out" }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="flex items-center justify-between gap-3 px-4 py-3 text-white">
        <p className="text-sm tabular-nums opacity-80" aria-live="polite">
          {toBn(index + 1)} / {toBn(count)}
        </p>
        <button ref={closeBtn} type="button" onClick={onClose} className={round} aria-label="বন্ধ করুন">
          <X className="size-5" aria-hidden />
        </button>
      </div>

      <div
        className="relative flex min-h-0 flex-1 items-center justify-center px-2 sm:px-16"
        onClick={(e) => e.target === e.currentTarget && onClose()}
        onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
        onTouchEnd={(e) => {
          if (touchX.current === null) return;
          const dx = e.changedTouches[0].clientX - touchX.current;
          touchX.current = null;
          if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
        }}
      >
        {count > 1 && (
          <button type="button" onClick={() => go(-1)} className={`${round} absolute left-2 z-10 sm:left-4`} aria-label="আগের ছবি">
            <ChevronLeft className="size-6" aria-hidden />
          </button>
        )}
        <img key={photo.id} src={photo.url} alt={photo.caption || "ব্যাচের স্মৃতির ছবি"} decoding="async" className="max-h-full max-w-full rounded-lg object-contain" style={{ animation: "fade 0.2s ease-out" }} />
        {count > 1 && (
          <button type="button" onClick={() => go(1)} className={`${round} absolute right-2 z-10 sm:right-4`} aria-label="পরের ছবি">
            <ChevronRight className="size-6" aria-hidden />
          </button>
        )}
      </div>

      <div className="px-5 pb-5 pt-3 text-center text-white">
        {photo.caption && <p className="mx-auto max-w-2xl text-lg font-semibold leading-snug">{photo.caption}</p>}
        <p className="mx-auto mt-1 flex max-w-2xl flex-wrap justify-center gap-x-4 gap-y-0.5 text-sm opacity-75">
          <span>{photo.category}</span>
          {meta.map((m) => (
            <span key={m}>{m}</span>
          ))}
          {photo.createdAt && <time dateTime={photo.createdAt}>{dhaka(photo.createdAt)}</time>}
        </p>
      </div>
    </div>
  );
}
