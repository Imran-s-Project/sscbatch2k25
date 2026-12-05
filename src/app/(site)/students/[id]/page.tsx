import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import ProfileCard from "@/components/profile/ProfileCard";
import ProfileFallback from "@/components/students/ProfileFallback";
import { getProfile } from "@/lib/server-data";

export const revalidate = 120;
const VALID_ID = /^[A-Za-z0-9_-]{1,128}$/;

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const { data } = VALID_ID.test(id) ? await getProfile(id) : { data: null };
  // When the server cannot show the profile, the page may still show it to a signed-in member: keep search engines out of that case.
  if (!data) return { title: "প্রোফাইল", robots: { index: false, follow: false } };
  const about = [data.group, data.school, data.district].filter(Boolean).join(", ");
  return {
    title: data.name,
    description: `${data.name}, SSC Batch 2K25${about ? `: ${about}` : ""}`,
    alternates: { canonical: `/students/${id}` },
  };
}

export default async function ProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!VALID_ID.test(id)) notFound();
  const { data, failed } = await getProfile(id);
  return (
    <div className="container-page py-8 md:py-12">
      <Link href="/students" className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-muted hover:text-brand">
        <ArrowLeft className="size-4" aria-hidden />
        শিক্ষার্থীর তালিকা
      </Link>
      {data ? <ProfileCard profile={data} /> : <ProfileFallback id={id} failed={failed} />}
    </div>
  );
}
