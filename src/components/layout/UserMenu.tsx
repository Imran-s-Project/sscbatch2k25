"use client";
import { ChevronDown, LayoutDashboard, LogOut, ShieldCheck, UserRound } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { useAuth } from "@/lib/auth-context";
import { ACCOUNT_STATUS, ROLE_LABEL } from "@/lib/constants";
import { explain } from "@/lib/errors";
import { Avatar } from "../ui/Avatar";
import { Badge } from "../ui/Badge";
import { Button } from "../ui/Button";
import { useToast } from "../ui/Toast";

const ITEM = "flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-[0.95rem] font-semibold text-ink hover:bg-surface-2 focus-visible:bg-surface-2";

/** The right end of the header: login buttons when signed out, an avatar with a small menu when signed in. */
export default function UserMenu() {
  const auth = useAuth();
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      root.current?.querySelector<HTMLElement>("[aria-haspopup]")?.focus();
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // Until we know who is signed in, keep the room the buttons will need so nothing jumps.
  if (auth.loading) return <span className="inline-block h-9 w-20 sm:w-[11.5rem]" aria-hidden="true" />;

  if (!auth.signedIn) {
    return (
      <>
        <Button href="/login" variant="ghost" size="sm">
          লগইন
        </Button>
        <Button href="/register" size="sm" className="hidden sm:inline-flex">
          নাম লেখান
        </Button>
      </>
    );
  }

  const name = auth.profile?.name || auth.user?.displayName || auth.user?.email || "আমি";
  const status = auth.account ? ACCOUNT_STATUS[auth.account.status] : null;

  const onMenuKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const items = [...e.currentTarget.querySelectorAll<HTMLElement>('[role="menuitem"]')];
    const at = items.indexOf(document.activeElement as HTMLElement);
    items[(at + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length]?.focus();
  };

  const signOut = async () => {
    setOpen(false);
    try {
      await auth.signOut();
      toast.success("লগআউট হয়েছে");
      router.push("/");
      router.refresh();
    } catch (e) {
      toast.error(explain(e).message);
    }
  };

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`${name}, অ্যাকাউন্ট মেনু`}
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-2 rounded-full border border-line bg-surface py-1 pl-1 pr-2.5 transition-colors hover:border-line-strong"
      >
        <Avatar name={name} src={auth.profile?.photoUrl} size={32} />
        <span className="hidden max-w-[8rem] truncate text-sm font-semibold sm:block">{name}</span>
        <ChevronDown className={`size-4 text-muted transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>

      {open && (
        <div role="menu" aria-label="অ্যাকাউন্ট" onKeyDown={onMenuKey} className="card absolute right-0 top-full z-50 mt-2 w-[min(18.5rem,calc(100vw-2rem))] p-2 shadow-pop">
          <div className="flex items-center gap-3 px-3 pb-3 pt-2">
            <Avatar name={name} src={auth.profile?.photoUrl} size={44} />
            <div className="min-w-0">
              <p className="truncate font-bold">{name}</p>
              <p className="truncate text-sm text-muted">{auth.user?.email}</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5 px-3 pb-3">
            {status && <Badge tone={status.tone}>{status.label}</Badge>}
            {auth.role && <Badge tone="brand">{ROLE_LABEL[auth.role]}</Badge>}
          </div>
          <div className="border-t border-line pt-1.5">
            <Link role="menuitem" href="/dashboard" onClick={() => setOpen(false)} className={ITEM}>
              <LayoutDashboard className="size-[1.15rem] text-muted" aria-hidden />
              আমার ড্যাশবোর্ড
            </Link>
            <Link role="menuitem" href="/dashboard/profile" onClick={() => setOpen(false)} className={ITEM}>
              <UserRound className="size-[1.15rem] text-muted" aria-hidden />
              প্রোফাইল সম্পাদনা
            </Link>
            {auth.role && (
              <Link role="menuitem" href="/admin" onClick={() => setOpen(false)} className={ITEM}>
                <ShieldCheck className="size-[1.15rem] text-muted" aria-hidden />
                অ্যাডমিন প্যানেল
              </Link>
            )}
          </div>
          <div className="mt-1.5 border-t border-line pt-1.5">
            <button type="button" role="menuitem" onClick={signOut} className={`${ITEM} text-bad`}>
              <LogOut className="size-[1.15rem]" aria-hidden />
              লগআউট
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
