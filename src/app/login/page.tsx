import AuthForm from "@/components/AuthForm";

export const metadata = { title: "লগইন" };
export default function LoginPage() {
  return <AuthForm mode="login" />;
}
