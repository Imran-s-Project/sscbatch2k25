import type { Metadata } from "next";
import EventsAdmin from "@/components/admin/EventsAdmin";

export const metadata: Metadata = { title: "ইভেন্ট" };

export default function EventsAdminPage() {
  return <EventsAdmin />;
}
