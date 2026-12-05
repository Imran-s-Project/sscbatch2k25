"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { Menu, Moon, Sun, X } from "lucide-react";
import { authClient } from "@/lib/firebase";
import { Logo } from "./Logo";

const LINKS = [["/", "হোম"], ["/#notices", "নোটিশ"], ["/#about", "আমাদের সম্পর্কে"]];

export default function Nav() {
  const [open, setOpen] = useState(false);
  const [dark, setDark] = useState(false);
  const [authed, setAuthed] = useState(false);

  useEffect(() => {
    setDark(document.documentElement.classList.contains("dark"));
    return onAuthStateChanged(authClient(), (u) => setAuthed(!!u));
  }, []);

  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    addEventListener("keydown", esc);
    document.body.style.overflow = "hidden";
    return () => { removeEventListener("keydown", esc); document.body.style.overflow = ""; };
  }, [open]);

  const flip = () => {
    document.documentElement.classList.toggle("dark", !dark);
    try { localStorage.setItem("theme", dark ? "light" : "dark"); } catch {}
    setDark(!dark);
  };

  const [href, label] = authed ? ["/dashboard", "ড্যাশবোর্ড"] : ["/login", "লগইন"];
  const links = LINKS.map(([h, l]) => (
    <Link key={h} href={h} onClick={() => setOpen(false)} className="nav-link">{l}</Link>
  ));

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-bg">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
        <Link href="/" aria-label="SSC Batch 2K25 হোম"><Logo /></Link>
        <nav className="hidden items-center gap-1 md:flex" aria-label="প্রধান মেনু">{links}</nav>
        <div className="flex items-center gap-2">
          <button className="icon-btn" onClick={flip} aria-label="থিম পরিবর্তন করুন">
            {dark ? <Sun size={18} /> : <Moon size={18} />}
          </button>
          <Link href={href} className="btn btn-primary hidden md:inline-flex">{label}</Link>
          <button className="icon-btn md:hidden" onClick={() => setOpen(true)} aria-label="মেনু খুলুন"><Menu size={20} /></button>
        </div>
      </div>
      {open && (
        <div className="fixed inset-0 z-50 md:hidden" role="dialog" aria-modal="true" aria-label="মেনু">
          <button className="absolute inset-0 bg-black/50" onClick={() => setOpen(false)} aria-label="মেনু বন্ধ করুন" />
          <div className="drawer">
            <button className="icon-btn ml-auto" onClick={() => setOpen(false)} aria-label="মেনু বন্ধ করুন"><X size={20} /></button>
            <nav className="mt-4 grid" aria-label="মোবাইল মেনু">{links}</nav>
            <Link href={href} onClick={() => setOpen(false)} className="btn btn-primary mt-6">{label}</Link>
          </div>
        </div>
      )}
    </header>
  );
}
