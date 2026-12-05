import type { Metadata } from "next";
import AdminOverview from "@/components/admin/AdminOverview";

export const metadata: Metadata = { title: "সারসংক্ষেপ" };

export default function AdminPage() {
  return <AdminOverview />;
}
