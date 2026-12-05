import type { Metadata } from "next";
import AuditAdmin from "@/components/admin/AuditAdmin";

export const metadata: Metadata = { title: "কার্যকলাপের খাতা" };

export default function AuditAdminPage() {
  return <AuditAdmin />;
}
