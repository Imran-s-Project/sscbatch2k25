import type { Metadata } from "next";
import NoticesAdmin from "@/components/admin/NoticesAdmin";

export const metadata: Metadata = { title: "নোটিশ" };

export default function NoticesAdminPage() {
  return <NoticesAdmin />;
}
