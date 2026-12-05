import type { Metadata } from "next";
import MessagesAdmin from "@/components/admin/MessagesAdmin";

export const metadata: Metadata = { title: "বার্তা" };

export default function MessagesAdminPage() {
  return <MessagesAdmin />;
}
