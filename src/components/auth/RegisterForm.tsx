"use client";
import { UserPlus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import AuthShell from "@/components/auth/AuthShell";
import { ProfileFields, VisibilityField, emptyProfileForm, type ProfileForm } from "@/components/profile/ProfileFields";
import { Button } from "@/components/ui/Button";
import { Callout } from "@/components/ui/Callout";
import { Field, Input, PasswordInput } from "@/components/ui/Field";
import { useAuth } from "@/lib/auth-context";
import { explain } from "@/lib/errors";
import { isEmail, validateProfile, type Errors } from "@/lib/validators";

type Failure = { message: string; hint?: string; loginLink?: boolean };

/**
 * Registration in one form: the account (email + password), who you are, and who may see your profile.
 * Behind the scenes: create the login → write the private account record (status "pending") and the profile
 * (not verified) in one batch → send the email-verification mail. An admin approves the account later.
 * If a previous attempt created the login but not the records, the same form finishes the job (no second login is created).
 */
export default function RegisterForm() {
  const auth = useAuth();
  const router = useRouter();
  const [form, setForm] = useState<ProfileForm>(emptyProfileForm);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Errors<string>>({});
  const [failure, setFailure] = useState<Failure | null>(null);
  const [busy, setBusy] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const navigating = useRef(false);
  const prefilled = useRef(false);

  // Signed in with a complete account: nothing to register.
  useEffect(() => {
    if (auth.signedIn && !auth.loading && !auth.accountMissing && !busy && !navigating.current) {
      navigating.current = true;
      router.replace("/dashboard");
    }
  }, [auth.signedIn, auth.loading, auth.accountMissing, busy, router]);

  const completing = auth.signedIn && auth.accountMissing;
  useEffect(() => {
    if (completing && !prefilled.current) {
      prefilled.current = true;
      setForm((f) => ({ ...f, name: f.name || auth.user?.displayName || "" }));
    }
  }, [completing, auth.user]);

  const change = <K extends keyof ProfileForm>(key: K, value: ProfileForm[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    if (errors[key]) setErrors((x) => ({ ...x, [key]: undefined }));
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setFailure(null);

    const mail = email.trim().toLowerCase();
    const checked = validateProfile({ ...form });
    const found: Errors<string> = { ...checked.errors };
    const needsLogin = !completing;
    if (needsLogin) {
      if (!isEmail(mail)) found.email = "সঠিক ইমেইল ঠিকানা দিন।";
      if (password.length < 8) found.password = "পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে।";
    }
    setErrors(found);
    if (Object.values(found).some(Boolean)) {
      setTimeout(() => formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(), 0);
      return;
    }

    setBusy(true);
    try {
      const [fbAuth, fbStore, { authClient, dbClient }] = await Promise.all([import("firebase/auth"), import("firebase/firestore"), import("@/lib/firebase")]);
      const a = authClient();

      // 1. The login. (If one already exists from an earlier, interrupted attempt, it is reused.)
      let user = a.currentUser;
      if (!user) {
        try {
          user = (await fbAuth.createUserWithEmailAndPassword(a, mail, password)).user;
        } catch (err) {
          const code = (err as { code?: string })?.code;
          const x = explain(err);
          if (code === "auth/email-already-in-use") setErrors({ email: "এই ইমেইলে আগেই অ্যাকাউন্ট আছে।" });
          setFailure({ message: x.message, hint: x.hint, loginLink: code === "auth/email-already-in-use" });
          return;
        }
      }
      await fbAuth.updateProfile(user, { displayName: checked.value.name }).catch(() => undefined);

      // 2. The account record and the profile, together or not at all.
      const db = dbClient();
      const batch = fbStore.writeBatch(db);
      batch.set(fbStore.doc(db, "users", user.uid), { email: user.email, status: "pending", createdAt: fbStore.serverTimestamp() });
      batch.set(fbStore.doc(db, "publicProfiles", user.uid), { ...checked.value, verified: false, createdAt: fbStore.serverTimestamp(), updatedAt: fbStore.serverTimestamp() });
      try {
        await batch.commit();
      } catch (err) {
        const x = explain(err);
        setFailure({ message: "অ্যাকাউন্ট খোলা হয়েছে, কিন্তু আপনার তথ্য সংরক্ষণ হয়নি। নিচের বোতামে আবার চাপ দিন।", hint: x.hint ?? x.message });
        return;
      }

      // 3. A verification mail is a courtesy: failing to send it must not undo anything.
      void fbAuth.sendEmailVerification(user).catch(() => undefined);
      navigating.current = true;
      await auth.refresh();
      router.replace("/dashboard?welcome=1");
    } catch (err) {
      const x = explain(err);
      setFailure({ message: x.message, hint: x.hint });
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      wide
      title={completing ? "নিবন্ধন সম্পূর্ণ করুন" : "ব্যাচের খাতায় নাম লেখান"}
      description={completing ? "আপনার লগইন তৈরি আছে, শুধু পরিচয়ের তথ্যটুকু বাকি।" : "এক মিনিটের কাজ। অ্যাডমিন যাচাই করলেই আপনার নাম তালিকায় উঠবে।"}
      footer={
        completing ? undefined : (
          <>
            আগেই অ্যাকাউন্ট আছে?{" "}
            <Link href="/login" className="font-bold text-brand underline underline-offset-4">
              লগইন করুন
            </Link>
          </>
        )
      }
    >
      <form ref={formRef} onSubmit={submit} noValidate className="grid gap-8">
        {failure && (
          <Callout tone="bad" title={failure.message} action={failure.loginLink ? <Link href="/login" className="btn btn-outline btn-sm">লগইন করুন</Link> : undefined}>
            {failure.hint}
          </Callout>
        )}

        {!completing && (
          <section className="grid gap-4" aria-labelledby="sec-account">
            <h2 id="sec-account" className="h2">
              অ্যাকাউন্ট
            </h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="ইমেইল" error={errors.email as string | undefined} required>
                <Input type="email" autoComplete="email" inputMode="email" value={email} onChange={(e) => { setEmail(e.target.value); if (errors.email) setErrors((x) => ({ ...x, email: undefined })); }} invalid={!!errors.email} />
              </Field>
              <Field label="পাসওয়ার্ড" error={errors.password as string | undefined} hint="কমপক্ষে ৮ অক্ষর।" required>
                <PasswordInput autoComplete="new-password" value={password} onChange={(e) => { setPassword(e.target.value); if (errors.password) setErrors((x) => ({ ...x, password: undefined })); }} invalid={!!errors.password} />
              </Field>
            </div>
          </section>
        )}

        <section className="grid gap-4" aria-labelledby="sec-identity">
          <h2 id="sec-identity" className="h2">
            আপনার পরিচয়
          </h2>
          <ProfileFields form={form} errors={errors} onChange={change} />
        </section>

        <section className="grid gap-4" aria-labelledby="sec-privacy">
          <h2 id="sec-privacy" className="h2">
            গোপনীয়তা
          </h2>
          <VisibilityField value={form.visibility} onChange={(v) => change("visibility", v)} />
        </section>

        <div className="grid gap-3">
          <Button type="submit" size="lg" full icon={UserPlus} loading={busy}>
            {completing ? "নিবন্ধন সম্পূর্ণ করুন" : "অ্যাকাউন্ট খুলুন"}
          </Button>
          <p className="text-center text-sm text-muted">নাম লেখালে ব্যাচের অ্যাডমিন আপনার নাম, রোল ও স্কুল দেখে আপনাকে যাচাই করবেন।</p>
        </div>
      </form>
    </AuthShell>
  );
}
