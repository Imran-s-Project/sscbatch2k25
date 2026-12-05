import type { Metadata } from "next";
import MyPosts from "@/components/dashboard/MyPosts";

export const metadata: Metadata = { title: "আমার লেখা" };

export default function PostsPage() {
  return <MyPosts />;
}
