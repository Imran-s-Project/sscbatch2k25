import { CalendarDays, ChevronRight, Images, PencilLine, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import Byline from "@/components/blog/Byline";
import RollCall from "@/components/home/RollCall";
import EventTicket from "@/components/events/EventTicket";
import NoticeSlip from "@/components/notices/NoticeSlip";
import { Button, buttonClass } from "@/components/ui/Button";
import { Callout } from "@/components/ui/Callout";
import { Section } from "@/components/ui/PageHeader";
import { SITE_NAME, SITE_URL } from "@/lib/config";
import { num, summary } from "@/lib/format";
import { getDirectory, getEvents, getNotices, getPhotos, getPosts, getPublicCounts, getSettings } from "@/lib/server-data";

export const revalidate = 60;
export const metadata: Metadata = { alternates: { canonical: "/" } };

const STEPS = [
  ["অ্যাকাউন্ট খুলুন", "ইমেইল ও পাসওয়ার্ডের সাথে নিজের নাম, রোল, স্কুল ও জেলা লিখুন। পুরোটা এক মিনিটের কাজ।"],
  ["অ্যাডমিন যাচাই করবেন", "আপনি আমাদের ব্যাচের কি না মিলিয়ে দেখে অ্যাডমিন অনুমোদন দেবেন। অপেক্ষার সময়টায় ড্যাশবোর্ডে প্রোফাইল গুছিয়ে নিতে পারবেন।"],
  ["তালিকায় নাম উঠবে", "শুরুতে আপনার প্রোফাইল শুধু যাচাইকৃত সদস্যরা দেখতে পান। কতটা খুলে দেবেন, সেটা আপনিই ঠিক করবেন: শুধু আপনি, শুধু সদস্যরা, অথবা সবাই।"],
] as const;

export default async function HomePage() {
  const [settings, directory, notices, events, photos, posts, counts] = await Promise.all([
    getSettings(),
    getDirectory(),
    getNotices(3),
    getEvents(),
    getPhotos(undefined, 5),
    getPosts(3),
    getPublicCounts(),
  ]);
  const failed = [settings, directory, notices, events, photos, posts, counts].some((r) => r.failed);
  const { heroTitle, heroText } = settings.data.home;

  // The register lists names in the order people signed up; the card shows the latest few.
  const register = [...directory.data].sort((a, b) => (a.createdAt ?? "").localeCompare(b.createdAt ?? ""));
  const recent = register.slice(-4);
  const members = settings.data.stats?.members ?? 0;

  const facts = [
    { icon: Users, value: members, label: "যাচাইকৃত সদস্য" },
    { icon: Images, value: counts.data.photos, label: "স্মৃতির ছবি" },
    { icon: CalendarDays, value: events.data.upcoming.length, label: "আসন্ন ইভেন্ট" },
  ].filter((f) => f.value > 0);

  const site = { "@context": "https://schema.org", "@type": "Organization", name: SITE_NAME, url: SITE_URL };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(site).replace(/</g, "\\u003c") }} />

      {failed && (
        <div className="container-page pt-5">
          <Callout tone="warn" title="কিছু তথ্য এখন দেখানো যাচ্ছে না">
            সংযোগে সমস্যা হচ্ছে। কিছুক্ষণ পরে পাতাটি আবার খুলুন।
          </Callout>
        </div>
      )}

      <section className="container-page grid items-center gap-10 py-10 md:py-14 lg:grid-cols-[1.05fr_0.95fr] lg:gap-14 lg:py-20">
        <div>
          <h1 className="display">{heroTitle}</h1>
          <p className="lead mt-5 max-w-xl">{heroText}</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Button href="/register" size="lg" icon={PencilLine}>
              নাম লেখান
            </Button>
            <Button href="/students" size="lg" variant="outline">
              শিক্ষার্থীদের দেখুন
            </Button>
          </div>
          {facts.length > 0 && (
            <dl className="mt-9 flex flex-wrap gap-x-10 gap-y-4">
              {facts.map((f) => (
                <div key={f.label}>
                  <dd className="text-3xl font-extrabold leading-none tabular-nums">{num(f.value)}</dd>
                  <dt className="mt-1.5 text-sm text-muted">{f.label}</dt>
                </div>
              ))}
            </dl>
          )}
        </div>
        <RollCall recent={recent} firstSerial={register.length - recent.length + 1} total={register.length} />
      </section>

      {notices.data.length > 0 && (
        <Section
          title="নোটিশ বোর্ড"
          description="ব্যাচের জরুরি খবর আর ঘোষণা।"
          action={
            <Link href="/notices" className="inline-flex items-center gap-1 font-semibold text-brand">
              সব নোটিশ <ChevronRight className="size-4" aria-hidden />
            </Link>
          }
        >
          <div className="grid gap-4 md:grid-cols-3">
            {notices.data.map((n) => (
              <NoticeSlip key={n.id} notice={n} compact />
            ))}
          </div>
        </Section>
      )}

      {events.data.upcoming.length > 0 && (
        <Section
          title="আসন্ন ইভেন্ট"
          description="নাম লিখিয়ে রাখুন, যাতে আসন আপনার জন্য থাকে।"
          action={
            <Link href="/events" className="inline-flex items-center gap-1 font-semibold text-brand">
              সব ইভেন্ট <ChevronRight className="size-4" aria-hidden />
            </Link>
          }
        >
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {events.data.upcoming.slice(0, 3).map((e) => (
              <EventTicket key={e.id} event={e} />
            ))}
          </div>
        </Section>
      )}

      {photos.data.length > 0 && (
        <Section
          title="স্মৃতির গ্যালারি"
          description="ব্যাচের বন্ধুদের তোলা ছবি, অ্যাডমিন দেখে প্রকাশ করেছেন।"
          action={
            <Link href="/gallery" className="inline-flex items-center gap-1 font-semibold text-brand">
              সব ছবি <ChevronRight className="size-4" aria-hidden />
            </Link>
          }
        >
          <div className="grid grid-cols-4 grid-rows-2 gap-2 md:gap-3">
            {photos.data.map((p, i) => (
              <Link key={p.id} href="/gallery" className={`group overflow-hidden rounded-2xl bg-surface-2 ${i === 0 ? "col-span-2 row-span-2" : ""}`}>
                {/* Plain <img>: photos are pre-compressed and live on ImgBB. */}
                <img src={i === 0 ? p.url : (p.thumb ?? p.url)} alt={p.caption || "ব্যাচের স্মৃতির ছবি"} loading="lazy" decoding="async" className="aspect-square size-full object-cover transition-transform duration-300 group-hover:scale-105" />
              </Link>
            ))}
          </div>
        </Section>
      )}

      {posts.data.length > 0 && (
        <Section
          title="ব্লগ"
          description="ব্যাচের বন্ধুদের লেখা।"
          action={
            <Link href="/blog" className="inline-flex items-center gap-1 font-semibold text-brand">
              সব লেখা <ChevronRight className="size-4" aria-hidden />
            </Link>
          }
        >
          <ul className="divide-y divide-line border-y border-line">
            {posts.data.map((p) => (
              <li key={p.id}>
                <Link href={`/blog/${p.id}`} className="group block py-5">
                  <h3 className="text-xl font-bold leading-snug group-hover:text-brand">{p.title}</h3>
                  <p className="mt-1.5 line-clamp-2 max-w-3xl text-muted">{p.excerpt || summary(p.body, 180)}</p>
                  <Byline author={p.authorName} date={p.publishedAt} body={p.body} className="mt-2" />
                </Link>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <Section title="কীভাবে নাম লেখাবেন" description="তিনটি ধাপ। প্রথমটা আপনার হাতে, বাকি দুটো ব্যাচের অ্যাডমিনের সাথে মিলে।">
        <ol className="grid gap-4 md:grid-cols-3">
          {STEPS.map(([title, text], i) => (
            <li key={title} className="card card-pad">
              <span className="grid size-9 place-items-center rounded-full bg-brand text-sm font-extrabold text-brand-ink">{num(i + 1)}</span>
              <h3 className="mt-3 text-lg font-bold">{title}</h3>
              <p className="mt-1.5 text-muted">{text}</p>
            </li>
          ))}
        </ol>
      </Section>

      <section className="container-page pb-14 md:pb-20">
        <div className="flex flex-wrap items-center justify-between gap-5 rounded-[1.6rem] bg-brand px-6 py-8 text-brand-ink md:px-10 md:py-10">
          <div className="min-w-0">
            <h2 className="h1">খাতায় আপনার নামটি এখনো নেই?</h2>
            <p className="mt-2 max-w-xl opacity-90">নাম লেখাতে কোনো খরচ নেই। পুরনো বন্ধুরা আপনাকে খুঁজছে।</p>
          </div>
          <Link href="/register" className={buttonClass({ variant: "soft", size: "lg" })}>
            <PencilLine className="size-[1.15em]" aria-hidden />
            নাম লেখান
          </Link>
        </div>
      </section>
    </>
  );
}
