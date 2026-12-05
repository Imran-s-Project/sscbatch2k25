import type { Metadata } from "next";
import BlogAdmin from "@/components/admin/BlogAdmin";

export const metadata: Metadata = { title: "ব্লগ" };

export default function BlogAdminPage() {
  return <BlogAdmin />;
}
