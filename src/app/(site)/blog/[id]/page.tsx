import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Byline from "@/components/blog/Byline";
import { ErrorState } from "@/components/ui/EmptyState";
import Prose from "@/components/ui/Prose";
import { SITE_NAME } from "@/lib/config";
import { summary } from "@/lib/format";
import { getPost } from "@/lib/server-data";

export const revalidate = 120;
const VALID_ID = /^[A-Za-z0-9_-]{1,128}$/;

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const { data } = VALID_ID.test(id) ? await getPost(id) : { data: null };
  if (!data) return { title: "লেখা", robots: { index: false } };
  const description = data.excerpt || summary(data.body, 160);
  return {
    title: data.title,
    description,
    authors: data.authorName ? [{ name: data.authorName }] : undefined,
    alternates: { canonical: `/blog/${id}` },
    openGraph: { type: "article", title: data.title, description, publishedTime: data.publishedAt },
  };
}

export default async function PostPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!VALID_ID.test(id)) notFound();
  const { data: post, failed } = await getPost(id);
  if (!post && !failed) notFound();

  const back = (
    <Link href="/blog" className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-muted hover:text-brand">
      <ArrowLeft className="size-4" aria-hidden />
      সব লেখা
    </Link>
  );
  if (!post) {
    return (
      <div className="container-narrow py-8 md:py-12">
        {back}
        <ErrorState title="লেখাটি এখন আনা যাচ্ছে না" error={new Error("unavailable")} />
      </div>
    );
  }

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    datePublished: post.publishedAt,
    ...(post.authorName ? { author: { "@type": "Person", name: post.authorName } } : {}),
    publisher: { "@type": "Organization", name: SITE_NAME },
  };

  return (
    <article className="container-narrow py-8 md:py-12">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      {back}
      <header>
        <h1 className="display !text-[clamp(2rem,5vw,3.2rem)]">{post.title}</h1>
        <Byline author={post.authorName} date={post.publishedAt} body={post.body} className="mt-4" />
      </header>
      <div className="mt-8">
        <Prose text={post.body} />
      </div>
    </article>
  );
}
