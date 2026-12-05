import { PencilLine } from "lucide-react";
import type { Metadata } from "next";
import StudentDirectory from "@/components/students/StudentDirectory";
import { Button } from "@/components/ui/Button";
import { PageHeader } from "@/components/ui/PageHeader";
import { getDirectory } from "@/lib/server-data";

export const revalidate = 120;
export const metadata: Metadata = {
  title: "শিক্ষার্থীর তালিকা",
  description: "SSC Batch 2K25-এর যাচাইকৃত শিক্ষার্থীদের তালিকা: নাম, রোল, স্কুল ও জেলা দিয়ে বন্ধুদের খুঁজে নিন।",
  alternates: { canonical: "/students" },
};

export default async function StudentsPage() {
  const { data, failed } = await getDirectory();
  return (
    <div className="container-page py-8 md:py-12">
      <PageHeader
        title="শিক্ষার্থীর তালিকা"
        description="ব্যাচের যাচাইকৃত বন্ধুরা, যাঁরা নিজেদের প্রোফাইল সবার জন্য খুলে রেখেছেন।"
        actions={
          <Button href="/register" icon={PencilLine}>
            নাম লেখান
          </Button>
        }
      />
      <div className="mt-8">
        <StudentDirectory entries={data} failed={failed} />
      </div>
    </div>
  );
}
