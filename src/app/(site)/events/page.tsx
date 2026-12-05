import { CalendarDays } from "lucide-react";
import type { Metadata } from "next";
import EventTicket from "@/components/events/EventTicket";
import { Callout } from "@/components/ui/Callout";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { getEvents } from "@/lib/server-data";

export const revalidate = 60;
export const metadata: Metadata = {
  title: "ইভেন্ট",
  description: "SSC Batch 2K25-এর রিইউনিয়ন, মিলনমেলা ও অন্যান্য অনুষ্ঠান। নাম লিখিয়ে আসন নিশ্চিত করুন।",
  alternates: { canonical: "/events" },
};

export default async function EventsPage() {
  const { data, failed } = await getEvents();
  const { upcoming, past } = data;
  return (
    <div className="container-page py-8 md:py-12">
      <PageHeader title="ইভেন্ট" description="ব্যাচের অনুষ্ঠানগুলো এক জায়গায়। যাচাইকৃত সদস্যরা নিজের নাম লিখিয়ে আসন নিশ্চিত করতে পারেন।" />

      {failed && (
        <Callout tone="warn" title="ইভেন্টের তালিকা এখন আনা যাচ্ছে না" className="mt-6">
          সংযোগে সমস্যা হচ্ছে। কিছুক্ষণ পরে পাতাটি আবার খুলুন।
        </Callout>
      )}

      <section className="mt-8" aria-labelledby="upcoming">
        <h2 id="upcoming" className="h2">
          আসছে
        </h2>
        {upcoming.length ? (
          <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {upcoming.map((e) => (
              <EventTicket key={e.id} event={e} />
            ))}
          </div>
        ) : (
          !failed && (
            <EmptyState icon={CalendarDays} title="এখন কোনো ইভেন্ট নেই" className="mt-4">
              নতুন ইভেন্ট ঠিক হলে এখানে আর নোটিশ বোর্ডে জানানো হবে।
            </EmptyState>
          )
        )}
      </section>

      {past.length > 0 && (
        <section className="mt-12" aria-labelledby="past">
          <h2 id="past" className="h2">
            আগের ইভেন্ট
          </h2>
          <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {past.slice(0, 12).map((e) => (
              <EventTicket key={e.id} event={e} past />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
