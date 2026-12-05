"use client";
import { CalendarCheck, Images, LayoutDashboard, LogOut, MailCheck, PenLine, ShieldCheck, UserRound, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState, type ReactNode } from "react";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Callout } from "@/components/ui/Callout";
import { useToast } from "@/components/ui/Toast";
import { Skeleton } from "@/components/ui/Skeleton";
import { ACCOUNT_STATUS, ROLE_LABEL } from "@/lib/constants";
import { useScrollToCurrent } from "@/lib/use-scroll-to-current";
import { useAuth } from "@/lib/auth-context";
import { explain } from "@/lib/errors";
import { isActive } from "@/components/layout/nav";

const LINKS = [
  { href: "/dashboard", label: "সারসংক্ষেপ", icon: LayoutDashboard },
  { href: "/dashboard/profile", label: "প্রোফাইল", icon: UserRound },
  { href: "/dashboard/photos", label: "আমার ছবি", icon: Images },
  { href: "/dashboard/posts", label: "আমার লেখা", icon: PenLine },
  { href: "/dashboard/events", label: "আমার ইভেন্ট", icon: CalendarCheck },
] as const;

const COOLDOWN = 60;

/** Shown once, right after registering (?welcome=1). */
function Welcome() {
  const params = useSearchParams();
  const router = useRouter();
  const [hidden, setHidden] = useState(false);
  if (params.get("welcome") !== "1" || hidden) return null;
  return (
    <Callout
      tone="ok"
      title="স্বাগতম! আপনার অ্যাকাউন্ট খোলা হয়েছে"
      className="mb-4"
      action={
        <Button
          size="sm"
          variant="outline"
          icon={X}
          onClick={() => {
            setHidden(true);
            router.replace("/dashboard");
          }}
        >
          বুঝেছি
        </Button>
      }
    >
      অ্যাডমিন আপনাকে যাচাই করলে নাম তালিকায় উঠবে। ততক্ষণ প্রোফাইল ছবি আর পরিচিতি গুছিয়ে নিন।
    </Callout>
  );
}

/** Asks for the verification email again, then makes the person wait a minute before asking once more. */
function VerifyEmail() {
  const auth = useAuth();
  const toast = useToast();
  const [wait, setWait] = useState(0);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  const send = async () => {
    if (!auth.user || busy || wait > 0) return;
    setBusy(true);
    try {
      const { sendEmailVerification } = await import("firebase/auth");
      await sendEmailVerification(auth.user);
      toast.success("যাচাইয়ের লিংক পাঠানো হয়েছে");
      setWait(COOLDOWN);
    } catch (e) {
      toast.error(explain(e).message);
    } finally {
      setBusy(false);
    }
  };

  const check = async () => {
    setBusy(true);
    try {
      await auth.refresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Callout
      tone="info"
      title="ইমেইলটি যাচাই করুন"
      className="mb-4"
      action={
        <>
          <Button size="sm" variant="outline" icon={MailCheck} loading={busy} disabled={wait > 0} onClick={send}>
            {wait > 0 ? `আবার পাঠান (${wait}s)` : "লিংক আবার পাঠান"}
          </Button>
          <Button size="sm" variant="ghost" onClick={check}>
            যাচাই করেছি
          </Button>
        </>
      }
    >
      {auth.user?.email} ঠিকানায় একটি লিংক পাঠানো হয়েছে। লিংকে চাপ দিলেই যাচাই হয়ে যাবে। পাসওয়ার্ড ভুলে গেলে এই ইমেইলেই রিসেট লিংক আসবে।
    </Callout>
  );
}

/**
 * The frame around every signed-in screen: who you are, what state your account is in, and where to go next.
 * Nobody signed out gets past it: they are sent to the login page and brought back here afterwards.
 */
export default function DashboardShell({ children }: { children: ReactNode }) {
  const auth = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!auth.loading && !auth.signedIn) router.replace(`/login?next=${encodeURIComponent(pathname)}`);
  }, [auth.loading, auth.signedIn, pathname, router]);

  const tabs = useScrollToCurrent<HTMLElement>(pathname, !auth.loading && auth.signedIn && !auth.accountMissing);

  if (auth.loading || !auth.signedIn) {
    return (
      <div className="container-page grid gap-4 py-10" aria-busy="true" aria-label="লোড হচ্ছে">
        <Skeleton className="h-16 w-72" />
        <Skeleton className="h-64" />
      </div>
    );
  }

  const name = auth.profile?.name || auth.user?.displayName || auth.user?.email || "সদস্য";
  const status = auth.account ? ACCOUNT_STATUS[auth.account.status] : null;
  const note = (auth.account as { statusNote?: string } | null)?.statusNote;
  const links = [...LINKS, ...(auth.role ? [{ href: "/admin", label: "অ্যাডমিন প্যানেল", icon: ShieldCheck }] : [])];

  return (
    <div className="container-page py-6 md:py-10">
      <Suspense fallback={null}>
        <Welcome />
      </Suspense>

      <header className="flex flex-wrap items-center gap-4">
        <Avatar name={name} src={auth.profile?.photoUrl} size={56} />
        <div className="min-w-0">
          <p className="h2 truncate">{name}</p>
          <div className="mt-1 flex flex-wrap gap-2">
            {status && <Badge tone={status.tone}>{status.label}</Badge>}
            {auth.role && <Badge tone="brand">{ROLE_LABEL[auth.role]}</Badge>}
          </div>
        </div>
        <Button
          className="ml-auto"
          variant="ghost"
          icon={LogOut}
          onClick={async () => {
            await auth.signOut();
            router.replace("/");
          }}
        >
          লগআউট
        </Button>
      </header>

      <div className="mt-5 grid gap-3 empty:hidden">
        {auth.accountMissing && (
          <Callout tone="warn" title="নিবন্ধন সম্পূর্ণ হয়নি" action={<Button href="/register" size="sm">নিবন্ধন সম্পূর্ণ করুন</Button>}>
            আপনার লগইন আছে, কিন্তু পরিচয়ের তথ্য সংরক্ষণ হয়নি। সম্পূর্ণ করলে অ্যাডমিন আপনাকে যাচাই করতে পারবেন।
          </Callout>
        )}
        {!auth.accountMissing && auth.loadError && (
          <Callout tone="bad" title="আপনার তথ্য আনা যায়নি" action={<Button size="sm" variant="outline" onClick={() => void auth.refresh()}>আবার চেষ্টা করুন</Button>}>
            {auth.loadError}
          </Callout>
        )}
        {auth.account?.status === "pending" && (
          <Callout tone="warn" title="অ্যাডমিনের অনুমোদনের অপেক্ষায়">
            অনুমোদন পেলে ছবি পাঠানো, লেখা জমা দেওয়া আর ইভেন্টে নাম লেখানো যাবে। ততক্ষণ প্রোফাইলটি গুছিয়ে নিন।
          </Callout>
        )}
        {auth.account?.status === "rejected" && (
          <Callout tone="bad" title="আপনার অনুরোধ গ্রহণ করা হয়নি" action={<Button href="/contact" size="sm" variant="outline">অ্যাডমিনকে জানান</Button>}>
            {note || "তথ্যে কোনো ভুল থাকলে প্রোফাইল ঠিক করে অ্যাডমিনকে জানান।"}
          </Callout>
        )}
        {auth.account?.status === "suspended" && (
          <Callout tone="bad" title="আপনার অ্যাকাউন্ট স্থগিত আছে" action={<Button href="/contact" size="sm" variant="outline">অ্যাডমিনকে জানান</Button>}>
            {note || "স্থগিত থাকা অবস্থায় প্রোফাইল বদলানো বা কিছু জমা দেওয়া যায় না।"}
          </Callout>
        )}
        {auth.user && !auth.user.emailVerified && !auth.accountMissing && <VerifyEmail />}
      </div>

      {!auth.accountMissing && (
        <div className="mt-6 grid items-start gap-6 lg:grid-cols-[13.5rem_minmax(0,1fr)]">
          <nav ref={tabs} aria-label="ড্যাশবোর্ড" className="relative no-scrollbar -mx-4 flex gap-1 overflow-x-auto px-4 lg:mx-0 lg:flex-col lg:overflow-visible lg:px-0">
            {links.map(({ href, label, icon: Icon }) => {
              const current = href === "/dashboard" ? pathname === href : isActive(pathname, href);
              return (
                <Link key={href} href={href} aria-current={current ? "page" : undefined} className="navlink shrink-0 gap-2.5 lg:w-full">
                  <Icon className="size-[1.1rem]" aria-hidden />
                  {label}
                </Link>
              );
            })}
          </nav>
          <div className="min-w-0">{children}</div>
        </div>
      )}
    </div>
  );
}
