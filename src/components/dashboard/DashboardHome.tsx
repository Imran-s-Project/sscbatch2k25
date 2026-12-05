"use client";
import { CalendarCheck, Eye, Images, PenLine, UserRound } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { Stat } from "@/components/ui/Stat";
import { VISIBILITY } from "@/lib/constants";
import { useAuth } from "@/lib/auth-context";
import { listDocs } from "@/lib/db";
import { toBn } from "@/lib/format";
import type { Photo, Post } from "@/lib/types";
import { useAsync } from "@/lib/use-async";
import { profileCompleteness } from "@/lib/validators";

/** The first screen after login: how complete the profile is, what to do next, and a count of what you have sent in. */
export default function DashboardHome() {
  const auth = useAuth();
  const uid = auth.user?.uid ?? "";
  const enabled = !!uid && !auth.accountMissing;

  const photos = useAsync(() => listDocs<Photo>("galleryPhotos", { where: [["ownerId", "==", uid]], limit: 100 }), `home-photos:${uid}`, enabled);
  const posts = useAsync(() => listDocs<Post>("blogPosts", { where: [["authorId", "==", uid]], limit: 100 }), `home-posts:${uid}`, enabled);
  const regs = useAsync(() => listDocs("eventRegistrations", { where: [["uid", "==", uid]], limit: 100 }), `home-regs:${uid}`, enabled);

  const meter = profileCompleteness(auth.profile);
  const first = (auth.profile?.name || auth.user?.displayName || "").split(" ")[0];
  const visibility = VISIBILITY.find((v) => v.value === auth.profile?.visibility);
  const approvedPhotos = photos.data?.filter((p) => p.status === "approved").length ?? 0;
  const waitingPhotos = photos.data?.filter((p) => p.status === "pending").length ?? 0;
  const published = posts.data?.filter((p) => p.status === "published").length ?? 0;
  const waitingPosts = posts.data?.filter((p) => p.status === "pending").length ?? 0;
  const count = (state: { loading: boolean; data?: unknown[]; error: unknown }, n: number | undefined) => (state.loading ? "…" : state.error ? "—" : toBn(n ?? 0));

  return (
    <div className="grid gap-6">
      <section className="card card-pad">
        <h1 className="h2">স্বাগতম{first && `, ${first}`}</h1>
        <div className="mt-4">
          <div className="flex items-baseline justify-between gap-3">
            <p className="font-semibold">প্রোফাইল {toBn(meter.percent)}% সম্পূর্ণ</p>
            <p className="text-sm text-muted">
              {toBn(meter.done)}/{toBn(meter.total)}
            </p>
          </div>
          <div role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={meter.percent} aria-label="প্রোফাইল কতটা সম্পূর্ণ" className="mt-2 h-2.5 overflow-hidden rounded-full bg-surface-2">
            <div className="h-full rounded-full bg-brand transition-[width] duration-500" style={{ width: `${meter.percent}%` }} />
          </div>
          {meter.done < meter.total ? (
            <div className="mt-4">
              <p className="text-sm text-muted">এগুলো যোগ করলে বন্ধুরা আপনাকে সহজে চিনতে পারবে:</p>
              <ul className="mt-2 flex flex-wrap gap-2">
                {meter.items
                  .filter((i) => !i.done)
                  .map((i) => (
                    <li key={i.key}>
                      <Link href="/dashboard/profile" className="chip">
                        {i.label}
                      </Link>
                    </li>
                  ))}
              </ul>
            </div>
          ) : (
            <p className="mt-3 text-sm text-ok">আপনার প্রোফাইলে সব তথ্য আছে।</p>
          )}
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-line pt-4">
          <Button href="/dashboard/profile" icon={UserRound}>
            প্রোফাইল সম্পাদনা
          </Button>
          <Button href={`/students/${uid}`} variant="outline" icon={Eye}>
            আমার প্রোফাইল দেখুন
          </Button>
          {visibility && (
            <p className="text-sm text-muted">
              দেখতে পায়: <Badge>{visibility.label}</Badge>
            </p>
          )}
        </div>
      </section>

      <section aria-labelledby="activity">
        <h2 id="activity" className="h2 mb-3">
          আমার কাজ
        </h2>
        {photos.loading || posts.loading || regs.loading ? (
          <div className="grid gap-3 sm:grid-cols-3">
            <Skeleton className="h-24" />
            <Skeleton className="h-24" />
            <Skeleton className="h-24" />
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-3">
            <Stat href="/dashboard/photos" icon={Images} label="প্রকাশিত ছবি" value={count(photos, approvedPhotos)} note={waitingPhotos ? `${toBn(waitingPhotos)}টি পর্যালোচনায়` : undefined} />
            <Stat href="/dashboard/posts" icon={PenLine} label="প্রকাশিত লেখা" value={count(posts, published)} note={waitingPosts ? `${toBn(waitingPosts)}টি পর্যালোচনায়` : undefined} />
            <Stat href="/dashboard/events" icon={CalendarCheck} label="নাম লেখানো ইভেন্ট" value={count(regs, regs.data?.length)} />
          </div>
        )}
      </section>

      {auth.isMember ? (
        <section className="card card-pad" aria-labelledby="next">
          <h2 id="next" className="h2">
            এরপর কী করবেন
          </h2>
          <ul className="mt-3 grid gap-2 text-muted">
            <li>
              স্কুলজীবনের কোনো ছবি আছে?{" "}
              <Link href="/dashboard/photos" className="font-semibold text-brand underline underline-offset-4">
                গ্যালারিতে পাঠান
              </Link>
            </li>
            <li>
              কিছু বলার আছে?{" "}
              <Link href="/dashboard/posts/new" className="font-semibold text-brand underline underline-offset-4">
                ব্লগে লিখুন
              </Link>
            </li>
            <li>
              ব্যাচের অনুষ্ঠানে আসবেন?{" "}
              <Link href="/events" className="font-semibold text-brand underline underline-offset-4">
                নাম লিখিয়ে রাখুন
              </Link>
            </li>
          </ul>
        </section>
      ) : (
        auth.account?.status === "pending" && (
          <section className="card card-pad">
            <h2 className="h2">অপেক্ষার সময়ে</h2>
            <p className="mt-2 text-muted">অ্যাডমিন আপনার নাম, রোল ও স্কুল দেখে যাচাই করেন। এতে সাধারণত অল্প সময় লাগে। যাচাই হলে ছবি পাঠানো, লেখা জমা দেওয়া ও ইভেন্টে নাম লেখানো চালু হয়ে যাবে।</p>
          </section>
        )
      )}
    </div>
  );
}
