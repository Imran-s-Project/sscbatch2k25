import { ArrowLeft, Clock, MapPin } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import CalendarButton from "@/components/events/CalendarButton";
import RsvpButton from "@/components/events/RsvpButton";
import { Callout } from "@/components/ui/Callout";
import { ErrorState } from "@/components/ui/EmptyState";
import { dayParts, summary } from "@/lib/format";
import { getEvent } from "@/lib/server-data";

export const revalidate = 60;
const VALID_ID = /^[A-Za-z0-9_-]{1,128}$/;

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const { data } = VALID_ID.test(id) ? await getEvent(id) : { data: null };
  if (!data) return { title: "ইভেন্ট", robots: { index: false } };
  const d = dayParts(data.startsAt);
  return {
    title: data.title,
    description: summary(data.description, 150) || `${d.day} ${d.month} ${d.year}, ${data.venue ?? "SSC Batch 2K25"}`,
    alternates: { canonical: `/events/${id}` },
  };
}

export default async function EventPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!VALID_ID.test(id)) notFound();
  const { data: e, failed } = await getEvent(id);
  if (!e && !failed) notFound();

  const back = (
    <Link href="/events" className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-muted hover:text-brand">
      <ArrowLeft className="size-4" aria-hidden />
      সব ইভেন্ট
    </Link>
  );
  if (!e) {
    return (
      <div className="container-page py-8 md:py-12">
        {back}
        <ErrorState title="ইভেন্টটি এখন আনা যাচ্ছে না" error={new Error("unavailable")} />
      </div>
    );
  }

  const d = dayParts(e.startsAt);
  const past = +new Date(e.startsAt) < Date.now();
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Event",
    name: e.title,
    startDate: e.startsAt,
    ...(e.venue ? { location: { "@type": "Place", name: e.venue } } : {}),
    ...(e.description ? { description: summary(e.description, 300) } : {}),
  };

  return (
    <div className="container-page py-8 md:py-12">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      {back}
      <article className="grid gap-8 lg:grid-cols-[1fr_22rem] lg:gap-12">
        <div className="min-w-0">
          <div className="flex items-start gap-4">
            <div className="grid shrink-0 place-items-center rounded-2xl border border-line-strong bg-surface px-4 py-3 text-center">
              <span className={`text-3xl font-extrabold leading-none tabular-nums ${past ? "text-muted" : "text-brand"}`}>{d.day}</span>
              <span className="mt-1 text-sm font-semibold">{d.month}</span>
              <span className="text-xs text-faint">{d.year}</span>
            </div>
            <div className="min-w-0">
              <h1 className="h1">{e.title}</h1>
              <ul className="mt-3 space-y-1.5 text-muted">
                <li className="flex items-center gap-2.5">
                  <Clock className="size-5 shrink-0 text-brand" aria-hidden />
                  {d.weekday}, {d.time}
                </li>
                {e.venue && (
                  <li className="flex items-center gap-2.5">
                    <MapPin className="size-5 shrink-0 text-brand" aria-hidden />
                    {e.venue}
                  </li>
                )}
              </ul>
            </div>
          </div>

          {failed && (
            <Callout tone="warn" className="mt-6">
              তথ্য সম্পূর্ণ আনা যায়নি।
            </Callout>
          )}
          {e.description ? <p className="mt-8 max-w-prose whitespace-pre-line text-lg leading-[1.9]">{e.description}</p> : <p className="mt-8 text-muted">এই ইভেন্টের বিস্তারিত এখনো যোগ করা হয়নি।</p>}
        </div>

        <aside className="card card-pad h-fit lg:sticky lg:top-24">
          <h2 className="h2">নাম লেখান</h2>
          <div className="mt-4">
            <RsvpButton id={e.id} title={e.title} capacity={e.capacity} registeredCount={e.registeredCount} past={past} />
          </div>
          {!past && (
            <div className="mt-4 border-t border-line pt-4">
              <CalendarButton event={{ id: e.id, title: e.title, description: summary(e.description, 400), venue: e.venue, startsAt: e.startsAt }} />
            </div>
          )}
        </aside>
      </article>
    </div>
  );
}
