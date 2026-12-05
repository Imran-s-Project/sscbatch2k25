import type { Metadata } from "next";
import ForgotForm from "@/components/auth/ForgotForm";

export const metadata: Metadata = { title: "পাসওয়ার্ড ফিরে পান", robots: { index: false, follow: false } };

export default function ForgotPage() {
  return <ForgotForm />;
}
