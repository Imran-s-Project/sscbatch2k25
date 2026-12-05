"use client";
import { useState, type CSSProperties } from "react";
import { hash, initial } from "@/lib/format";

/** A round profile picture. Falls back to the first letter of the name on a tint picked from the name (also if the image fails to load). */
export function Avatar({ name, src, size = 44, className = "" }: { name?: string; src?: string; size?: number; className?: string }) {
  const [broken, setBroken] = useState(false);
  const box: CSSProperties = { width: size, height: size };
  if (src && !broken) {
    return (
      // A plain <img> on purpose: photos are already compressed before upload and live on ImgBB, so next/image has nothing to optimise.
      <img src={src} alt="" width={size} height={size} loading="lazy" decoding="async" onError={() => setBroken(true)} style={box} className={`shrink-0 rounded-full bg-surface-2 object-cover ${className}`} />
    );
  }
  return (
    <span aria-hidden="true" style={{ ...box, fontSize: size * 0.42, "--h": hash(name ?? "") % 360 } as CSSProperties} className={`avatar-fallback grid shrink-0 place-items-center rounded-full font-bold ${className}`}>
      {initial(name)}
    </span>
  );
}
