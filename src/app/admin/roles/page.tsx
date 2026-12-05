import type { Metadata } from "next";
import RolesAdmin from "@/components/admin/RolesAdmin";

export const metadata: Metadata = { title: "ভূমিকা" };

export default function RolesPage() {
  return <RolesAdmin />;
}
