import type { Metadata } from "next";
import RegisterForm from "@/components/auth/RegisterForm";

export const metadata: Metadata = {
  title: "নাম লেখান",
  description: "SSC Batch 2K25-এর খাতায় আপনার নাম লিখুন। অ্যাডমিন যাচাই করলে প্রোফাইল তালিকায় উঠবে।",
  robots: { index: false, follow: true },
};

export default function RegisterPage() {
  return <RegisterForm />;
}
