import { PenLine, ScrollText } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import Byline from "@/components/blog/Byline";
import { Button } from "@/components/ui/Button";
import { Callout } from "@/components/ui/Callout";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { summary } from "@/lib/format";
import { getPosts } from "@/lib/server-data";

export const revalidate = 60;
export const metadata: Metadata = {
  title: "ব্লগ",
  description: "SSC Batch 2K25-এর বন্ধুদের লেখা: স্মৃতি, অভিজ্ঞতা আর পরামর্শ।",
  alternates: { canonical: "/blog" },
};

export default async function BlogPage() {
  const { data, failed } = await getPosts(30);
  return (
    <div className="container-narrow py-8 md:py-12">
      <PageHeader
        title="ব্লগ"
        description="ব্যাচের বন্ধুদের লেখা স্মৃতি, অভিজ্ঞতা আর পরামর্শ। অ্যাডমিন দেখে প্রকাশ করেন।"
        actions={
          <Button href="/dashboard/posts/new" variant="outline" icon={PenLine}>
            লেখা পাঠান
          </Button>
        }
      />
      <div className="mt-8">
        {failed && (
          <Callout tone="warn" title="লেখা এখন আনা যাচ্ছে না">
            সংযোগে সমস্যা হচ্ছে। কিছুক্ষণ পরে পাতাটি আবার খুলুন।
          </Callout>
        )}
        {data.length > 0 && (
          <ul className="divide-y divide-line border-y border-line">
            {data.map((p) => (
              <li key={p.id}>
                <Link href={`/blog/${p.id}`} className="group block py-6">
                  <h2 className="text-2xl font-bold leading-snug group-hover:text-brand">{p.title}</h2>
                  <p className="mt-2 line-clamp-3 text-muted">{p.excerpt || summary(p.body, 220)}</p>
                  <Byline author={p.authorName} date={p.publishedAt} body={p.body} className="mt-3" />
                </Link>
              </li>
            ))}
          </ul>
        )}
        {!failed && data.length === 0 && (
          <EmptyState icon={ScrollText} title="এখনো কোনো লেখা নেই" action={<Button href="/dashboard/posts/new" icon={PenLine}>প্রথম লেখাটি লিখুন</Button>}>
            স্কুলের স্মৃতি, কোনো অভিজ্ঞতা কিংবা পরের ধাপের পরামর্শ, যা ইচ্ছা লিখুন। অ্যাডমিন দেখে প্রকাশ করবেন।
          </EmptyState>
        )}
      </div>
    </div>
  );
}
