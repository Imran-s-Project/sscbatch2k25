import type { Metadata } from "next";
import SettingsAdmin from "@/components/admin/SettingsAdmin";

export const metadata: Metadata = { title: "সেটিংস" };

export default function SettingsAdminPage() {
  return <SettingsAdmin />;
}
