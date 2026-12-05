import type { Metadata } from "next";
import GalleryAdmin from "@/components/admin/GalleryAdmin";

export const metadata: Metadata = { title: "গ্যালারি" };

export default function GalleryAdminPage() {
  return <GalleryAdmin />;
}
