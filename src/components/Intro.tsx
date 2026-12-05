"use client";
import { useEffect, useState } from "react";
import { Mark } from "./Logo";

export default function Intro() {
  const [gone, setGone] = useState(false);

  useEffect(() => {
    if (document.documentElement.dataset.seen) return setGone(true);
    try { sessionStorage.setItem("ssc-intro", "1"); } catch {}
    const t = setTimeout(() => setGone(true), 2400);
    return () => clearTimeout(t);
  }, []);

  if (gone) return null;
  return (
    <div className="intro" aria-hidden="true">
      <div className="grid justify-items-center gap-6">
        <div className="pop"><Mark size={96} draw invert /></div>
        <p className="word text-xl font-extrabold tracking-[.3em]">SSC BATCH 2K25</p>
      </div>
    </div>
  );
}
