import type { Metadata } from "next";
import PostEditor from "@/components/dashboard/PostEditor";

export const metadata: Metadata = { title: "নতুন লেখা" };

export default function NewPostPage() {
  return <PostEditor />;
}
