import type { Metadata } from "next";
import MyEvents from "@/components/dashboard/MyEvents";

export const metadata: Metadata = { title: "আমার ইভেন্ট" };

export default function MyEventsPage() {
  return <MyEvents />;
}
