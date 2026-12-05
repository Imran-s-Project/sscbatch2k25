import type { Metadata } from "next";
import { notFound } from "next/navigation";
import PostEditor from "@/components/dashboard/PostEditor";

export const metadata: Metadata = { title: "লেখা সম্পাদনা" };

export default async function EditPostPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(id)) notFound();
  return <PostEditor id={id} />;
}
