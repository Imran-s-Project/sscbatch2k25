import Link from "next/link";
import { adminDb, adminReady } from "@/lib/firebase-admin";

export const revalidate = 300;

const DEFAULTS = {
  heroTitle: "SSC ব্যাচ 2K25-এর নিজস্ব ডিজিটাল কমিউনিটি",
  heroText: "বন্ধুত্ব, স্মৃতি আর পরিচয়ের এক ঠিকানা — প্রোফাইল তৈরি করুন, সহপাঠীদের সাথে যুক্ত থাকুন, আর একসাথে এগিয়ে চলুন।",
};
const PILLARS = [
  ["বন্ধুত্ব", "ব্যাচের সবাই এক ঠিকানায়।"],
  ["স্মৃতি", "স্কুলজীবনের মুহূর্তগুলো সবার জন্য সংরক্ষিত থাকুক।"],
  ["পরিচয়", "নিজের প্রোফাইল, নিজের নিয়ন্ত্রণে।"],
];

type Notice = { id: string; title?: string; body?: string; pinned?: boolean; publishedAt?: { toDate(): Date }; expiresAt?: { toMillis(): number } };
type Data = { cfg: typeof DEFAULTS; stats: { total: number; verified: number } | null; notices: Notice[] };

// All figures come from Firestore. Without server credentials the page shows empty states, never fake numbers.
async function load(): Promise<Data> {
  const empty: Data = { cfg: DEFAULTS, stats: null, notices: [] };
  if (!adminReady) return empty;
  try {
    const people = adminDb.collection("publicProfiles");
    const [cfg, all, ok, news] = await Promise.all([
      adminDb.doc("siteSettings/home").get(),
      people.count().get(),
      people.where("verified", "==", true).count().get(),
      adminDb.collection("announcements").orderBy("pinned", "desc").orderBy("publishedAt", "desc").limit(10).get(),
    ]);
    const now = Date.now();
    return {
      cfg: { ...DEFAULTS, ...(cfg.data() as Partial<typeof DEFAULTS> | undefined) },
      stats: { total: all.data().count, verified: ok.data().count },
      notices: news.docs
        .map((d) => ({ id: d.id, ...d.data() }) as Notice)
        .filter((n) => !n.expiresAt || n.expiresAt.toMillis() > now)
        .slice(0, 3),
    };
  } catch {
    return empty;
  }
}

const fmt = (d?: { toDate(): Date }) => d?.toDate().toLocaleDateString("bn-BD", { day: "numeric", month: "long", year: "numeric" });

export default async function Home() {
  const { cfg, stats, notices } = await load();
  const nums = [["মোট সদস্য", stats?.total], ["যাচাইকৃত সদস্য", stats?.verified]] as const;

  return (
    <>
      <section className="mx-auto grid max-w-6xl items-end gap-12 px-5 pb-20 pt-14 md:grid-cols-[1.1fr_.9fr] md:pt-24">
        <div>
          <h1 className="text-[2.15rem] font-bold leading-[1.3] tracking-tight md:text-5xl md:leading-[1.25]">{cfg.heroTitle}</h1>
          <p className="mt-5 max-w-xl text-lg text-muted">{cfg.heroText}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/register" className="btn btn-primary">যোগ দিন</Link>
            <Link href="/login" className="btn btn-ghost">লগইন</Link>
          </div>
        </div>
        <div>
          <p className="hero-num" aria-hidden="true">2K25</p>
          <p className="mt-4 text-lg font-semibold">আমাদের স্মৃতি। আমাদের কমিউনিটি। আমাদের পরিচয়।</p>
          <div className="mt-6 flex gap-10 border-t-2 border-ink pt-5">
            {nums.map(([label, value]) => (
              <div key={label}>
                <p className="text-3xl font-bold tabular-nums">{value ?? "—"}</p>
                <p className="text-sm text-muted">{label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="notices" className="mx-auto max-w-6xl px-5 pb-20">
        <h2 className="text-2xl font-bold">সর্বশেষ নোটিশ</h2>
        <ul className="mt-6 border-t-2 border-ink">
          {notices.length ? (
            notices.map((n) => (
              <li key={n.id} className="flex items-baseline justify-between gap-6 border-b border-line py-4">
                <div className="min-w-0">
                  <h3 className="font-semibold">{n.pinned && <span className="badge mr-2">পিন করা</span>}{n.title}</h3>
                  {n.body && <p className="mt-1 line-clamp-2 text-sm text-muted">{n.body}</p>}
                </div>
                <time className="shrink-0 text-sm text-muted">{fmt(n.publishedAt)}</time>
              </li>
            ))
          ) : (
            <li className="py-6 text-muted">এখনো কোনো নোটিশ প্রকাশিত হয়নি।</li>
          )}
        </ul>
      </section>

      <section id="about" className="bg-brand text-brand-ink">
        <div className="mx-auto max-w-6xl px-5 py-20">
          <h2 className="text-2xl font-bold">আমাদের সম্পর্কে</h2>
          <p className="mt-3 max-w-2xl text-lg opacity-90">SSC Batch 2K25 একই ব্যাচের শিক্ষার্থীদের সংযোগ, স্মৃতি আর অর্জনের নিজস্ব প্ল্যাটফর্ম।</p>
          <div className="mt-12 grid gap-8 md:grid-cols-3 md:gap-0">
            {PILLARS.map(([title, text]) => (
              <div key={title} className="md:border-l md:border-brand-ink/40 md:px-8 md:first:border-l-0 md:first:pl-0">
                <h3 className="text-xl font-bold">{title}</h3>
                <p className="mt-2 opacity-90">{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
