import { Megaphone } from "lucide-react";
import type { Metadata } from "next";
import NoticeSlip from "@/components/notices/NoticeSlip";
import { Callout } from "@/components/ui/Callout";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageHeader } from "@/components/ui/PageHeader";
import { getNotices } from "@/lib/server-data";

export const revalidate = 60;
export const metadata: Metadata = {
  title: "নোটিশ বোর্ড",
  description: "SSC Batch 2K25-এর জরুরি নোটিশ ও ঘোষণা।",
  alternates: { canonical: "/notices" },
};

export default async function NoticesPage() {
  const { data, failed } = await getNotices(50);
  return (
    <div className="container-narrow py-8 md:py-12">
      <PageHeader title="নোটিশ বোর্ড" description="ব্যাচের জরুরি খবর ও ঘোষণা। পিন করা নোটিশ সবার উপরে থাকে।" />
      <div className="mt-8 grid gap-4">
        {failed && (
          <Callout tone="warn" title="নোটিশ এখন আনা যাচ্ছে না">
            সংযোগে সমস্যা হচ্ছে। কিছুক্ষণ পরে পাতাটি আবার খুলুন।
          </Callout>
        )}
        {data.map((n) => (
          <NoticeSlip key={n.id} notice={n} />
        ))}
        {!failed && data.length === 0 && (
          <EmptyState icon={Megaphone} title="এখন কোনো নোটিশ নেই">
            নতুন ঘোষণা এলে এখানে দেখা যাবে।
          </EmptyState>
        )}
      </div>
    </div>
  );
}
