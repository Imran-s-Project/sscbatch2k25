"use client";
import { MailCheck, Send } from "lucide-react";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import AuthShell from "@/components/auth/AuthShell";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import { explain } from "@/lib/errors";
import { isEmail } from "@/lib/validators";

/** Sends a password-reset email. The answer is the same whether or not the address has an account, so nobody can use this page to find out who is a member. */
export default function ForgotForm() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const mail = email.trim().toLowerCase();
    if (!isEmail(mail)) return setError("সঠিক ইমেইল ঠিকানা দিন।");
    setError("");
    setBusy(true);
    try {
      const [{ sendPasswordResetEmail }, { authClient }] = await Promise.all([import("firebase/auth"), import("@/lib/firebase")]);
      await sendPasswordResetEmail(authClient(), mail);
      setSent(true);
    } catch (err) {
      if ((err as { code?: string })?.code === "auth/user-not-found") setSent(true);
      else setError(explain(err).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title="পাসওয়ার্ড ফিরে পান"
      description="অ্যাকাউন্টের ইমেইল দিন, আমরা নতুন পাসওয়ার্ড বানানোর লিংক পাঠাব।"
      footer={
        <Link href="/login" className="font-bold text-brand underline underline-offset-4">
          লগইনে ফিরুন
        </Link>
      }
    >
      {sent ? (
        <div role="status" className="grid justify-items-center gap-3 py-4 text-center">
          <span className="grid size-14 place-items-center rounded-2xl bg-ok-soft text-ok">
            <MailCheck className="size-7" aria-hidden />
          </span>
          <h2 className="h2">ইমেইল দেখুন</h2>
          <p className="text-muted">এই ঠিকানায় অ্যাকাউন্ট থাকলে একটি লিংক পাঠানো হয়েছে। না পেলে স্প্যাম ফোল্ডারটাও দেখুন।</p>
        </div>
      ) : (
        <form onSubmit={submit} noValidate className="grid gap-4">
          <Field label="ইমেইল" error={error}>
            <Input type="email" autoComplete="email" inputMode="email" autoFocus value={email} onChange={(e) => setEmail(e.target.value)} invalid={!!error} />
          </Field>
          <Button type="submit" size="lg" full icon={Send} loading={busy}>
            লিংক পাঠান
          </Button>
        </form>
      )}
    </AuthShell>
  );
}
