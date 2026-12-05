"use client";
import { LogIn } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import AuthShell from "@/components/auth/AuthShell";
import { Button } from "@/components/ui/Button";
import { Callout } from "@/components/ui/Callout";
import { Field, Input, PasswordInput } from "@/components/ui/Field";
import { useAuth } from "@/lib/auth-context";
import { explain } from "@/lib/errors";
import { safeNext } from "@/lib/redirect";
import { isEmail } from "@/lib/validators";

/**
 * Where to go after login (?next=). It is read from the address only at the moment it is needed, in the browser. Reading it
 * with useSearchParams() would force the whole page behind a Suspense fallback, and the form would be missing from the HTML
 * the server sends (a blank page until the scripts have loaded).
 */
const afterLogin = () => safeNext(new URLSearchParams(window.location.search).get("next"));

export default function LoginForm() {
  const auth = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [failure, setFailure] = useState<{ message: string; hint?: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const leaving = useRef(false);

  // Somebody who is already signed in has nothing to do here.
  useEffect(() => {
    if (auth.signedIn && !auth.loading && !leaving.current) {
      leaving.current = true;
      router.replace(afterLogin());
    }
  }, [auth.signedIn, auth.loading, router]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const mail = email.trim().toLowerCase();
    const found: typeof errors = {};
    if (!isEmail(mail)) found.email = "সঠিক ইমেইল ঠিকানা দিন।";
    if (!password) found.password = "পাসওয়ার্ড লিখুন।";
    setErrors(found);
    setFailure(null);
    if (found.email || found.password) return;

    setBusy(true);
    try {
      const [{ signInWithEmailAndPassword }, { authClient }] = await Promise.all([import("firebase/auth"), import("@/lib/firebase")]);
      await signInWithEmailAndPassword(authClient(), mail, password);
      leaving.current = true;
      router.replace(afterLogin());
    } catch (err) {
      const x = explain(err);
      setFailure({ message: x.message, hint: x.hint });
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title="লগইন"
      description="আপনার ড্যাশবোর্ডে ঢুকুন: প্রোফাইল, ছবি আর লেখা সেখান থেকেই চলে।"
      footer={
        <>
          এখনো নাম লেখাননি?{" "}
          <Link href="/register" className="font-bold text-brand underline underline-offset-4">
            নাম লেখান
          </Link>
        </>
      }
    >
      <form onSubmit={submit} noValidate className="grid gap-4">
        {failure && (
          <Callout tone="bad" title={failure.message}>
            {failure.hint}
          </Callout>
        )}
        <Field label="ইমেইল" error={errors.email}>
          <Input type="email" autoComplete="email" inputMode="email" autoFocus value={email} onChange={(e) => setEmail(e.target.value)} invalid={!!errors.email} />
        </Field>
        <Field label="পাসওয়ার্ড" error={errors.password}>
          <PasswordInput autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} invalid={!!errors.password} />
        </Field>
        <Button type="submit" size="lg" full icon={LogIn} loading={busy || (auth.signedIn && !auth.loading)}>
          লগইন করুন
        </Button>
        <Link href="/forgot" className="text-center text-sm font-semibold text-brand underline-offset-4 hover:underline">
          পাসওয়ার্ড ভুলে গেছেন?
        </Link>
      </form>
    </AuthShell>
  );
}
