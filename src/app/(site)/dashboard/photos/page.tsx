import type { Metadata } from "next";
import MyPhotos from "@/components/dashboard/MyPhotos";

export const metadata: Metadata = { title: "আমার ছবি" };

export default function PhotosPage() {
  return <MyPhotos />;
}
