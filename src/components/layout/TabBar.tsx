"use client";
import { Bell, CalendarDays, ChevronRight, Ellipsis, House, Images, LayoutDashboard, LogIn, Mail, PenLine, ShieldCheck, UserPlus, Users, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { Modal } from "../ui/Modal";
import { isActive } from "./nav";

const TABS: { href: string; label: string; icon: LucideIcon }[] = [
  { href: "/", label: "হোম", icon: House },
  { href: "/students", label: "শিক্ষার্থী", icon: Users },
  { href: "/gallery", label: "গ্যালারি", icon: Images },
  { href: "/events", label: "ইভেন্ট", icon: CalendarDays },
];

const MORE: { href: string; label: string; note: string; icon: LucideIcon }[] = [
  { href: "/notices", label: "নোটিশ", note: "ব্যাচের ঘোষণা ও জরুরি খবর", icon: Bell },
  { href: "/blog", label: "ব্লগ", note: "সদস্যদের লেখা", icon: PenLine },
  { href: "/contact", label: "যোগাযোগ", note: "অ্যাডমিনকে লিখুন", icon: Mail },
];

function Row({ href, icon: Icon, label, note, onNavigate }: { href: string; icon: LucideIcon; label: string; note?: string; onNavigate: () => void }) {
  return (
    <Link href={href} onClick={onNavigate} className="flex min-h-14 items-center gap-3.5 rounded-2xl px-2.5 py-2 hover:bg-surface-2">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand">
        <Icon className="size-5" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-bold">{label}</span>
        {note && <span className="block truncate text-sm text-muted">{note}</span>}
      </span>
      <ChevronRight className="size-4 text-faint" aria-hidden />
    </Link>
  );
}

/** The phone navigation: four main places and a sheet for the rest. Hidden on wide screens, where the header has the links. */
export default function TabBar() {
  const pathname = usePathname();
  const auth = useAuth();
  const [more, setMore] = useState(false);

  useEffect(() => setMore(false), [pathname]);

  const inMore = [...MORE, { href: "/login" }, { href: "/register" }, { href: "/dashboard" }, { href: "/admin" }].some((m) => isActive(pathname, m.href));
  const close = () => setMore(false);

  return (
    <>
      <nav className="tabbar" aria-label="মোবাইল মেনু">
        {TABS.map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} className="tabbar-item" aria-current={isActive(pathname, href) ? "page" : undefined}>
            <Icon className="size-[1.4rem]" aria-hidden />
            {label}
          </Link>
        ))}
        <button type="button" className="tabbar-item" data-active={inMore} aria-haspopup="dialog" aria-expanded={more} onClick={() => setMore(true)}>
          <Ellipsis className="size-[1.4rem]" aria-hidden />
          আরও
        </button>
      </nav>

      <Modal open={more} onClose={close} title="আরও">
        <div className="-mx-2 grid gap-0.5">
          {MORE.map((m) => (
            <Row key={m.href} {...m} onNavigate={close} />
          ))}
        </div>
        <div className="-mx-2 mt-2 grid gap-0.5 border-t border-line pt-2">
          {auth.signedIn ? (
            <>
              <Row href="/dashboard" icon={LayoutDashboard} label="আমার ড্যাশবোর্ড" note="প্রোফাইল, ছবি ও লেখা" onNavigate={close} />
              {auth.role && <Row href="/admin" icon={ShieldCheck} label="অ্যাডমিন প্যানেল" onNavigate={close} />}
            </>
          ) : (
            <>
              <Row href="/login" icon={LogIn} label="লগইন" onNavigate={close} />
              <Row href="/register" icon={UserPlus} label="নাম লেখান" note="ব্যাচের তালিকায় যুক্ত হোন" onNavigate={close} />
            </>
          )}
        </div>
      </Modal>
    </>
  );
}
