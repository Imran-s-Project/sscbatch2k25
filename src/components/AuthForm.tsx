"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent, type InputHTMLAttributes } from "react";
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  updateProfile,
} from "firebase/auth";
import { doc, serverTimestamp, writeBatch } from "firebase/firestore";
import { authClient, dbClient } from "@/lib/firebase";
import { Mark } from "./Logo";

const FAIL = "কিছু একটা সমস্যা হয়েছে, আবার চেষ্টা করুন।";
const ERR: Record<string, string> = {
  mismatch: "দুটি পাসওয়ার্ড মিলছে না।",
  "auth/email-already-in-use": "এই ইমেইল দিয়ে আগেই অ্যাকাউন্ট খোলা হয়েছে।",
  "auth/invalid-credential": "ইমেইল বা পাসওয়ার্ড সঠিক নয়।",
  "auth/weak-password": "পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।",
  "auth/too-many-requests": "অনেকবার চেষ্টা হয়েছে, একটু পরে আবার চেষ্টা করুন।",
};

type FieldProps = InputHTMLAttributes<HTMLInputElement> & { n: string; label: string };
const Field = ({ n, label, ...rest }: FieldProps) => (
  <label className="block text-sm">
    <span className="mb-1.5 block font-medium">{label}</span>
    <input name={n} required className="input" {...rest} />
  </label>
);

export default function AuthForm({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const reg = mode === "register";

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    setBusy(true);
    setMsg(null);
    try {
      if (reg) {
        if (f.password !== f.confirm) throw { code: "mismatch" };
        const { user } = await createUserWithEmailAndPassword(authClient(), f.email, f.password);
        await updateProfile(user, { displayName: f.name });
        const batch = writeBatch(dbClient());
        batch.set(doc(dbClient(), "users", user.uid), { email: f.email, role: "student", status: "pending", createdAt: serverTimestamp() });
        batch.set(doc(dbClient(), "publicProfiles", user.uid), {
          name: f.name, school: f.school, district: f.district, group: f.group,
          passingYear: Number(f.year), visibility: "private", verified: false, createdAt: serverTimestamp(),
        });
        await batch.commit();
        await sendEmailVerification(user);
      } else {
        await signInWithEmailAndPassword(authClient(), f.email, f.password);
      }
      router.push("/dashboard");
    } catch (err) {
      setMsg({ ok: false, text: ERR[(err as { code?: string }).code ?? ""] ?? FAIL });
    } finally {
      setBusy(false);
    }
  }

  async function reset() {
    const email = new FormData(form.current!).get("email");
    if (!email) return setMsg({ ok: false, text: "প্রথমে ইমেইল লিখুন।" });
    try {
      await sendPasswordResetEmail(authClient(), String(email));
      setMsg({ ok: true, text: "পাসওয়ার্ড রিসেটের লিংক ইমেইলে পাঠানো হয়েছে।" });
    } catch {
      setMsg({ ok: false, text: FAIL });
    }
  }

  return (
    <div className="mx-auto grid min-h-[calc(100dvh-4rem)] max-w-md items-center px-5 py-10">
      <div className="panel p-7 sm:p-8">
        <Mark size={44} />
        <h1 className="mt-5 text-2xl font-bold">{reg ? "অ্যাকাউন্ট খুলুন" : "আবার স্বাগতম"}</h1>
        <p className="mt-1 text-sm text-muted">
          {reg ? "তথ্য দিন। অ্যাডমিন যাচাইয়ের পর আপনার প্রোফাইল যাচাইকৃত হবে।" : "আপনার অ্যাকাউন্টে প্রবেশ করুন।"}
        </p>
        <form ref={form} onSubmit={submit} className="mt-6 grid gap-4">
          {reg && <Field n="name" label="পূর্ণ নাম" autoComplete="name" />}
          <Field n="email" type="email" label="ইমেইল" autoComplete="email" />
          <Field n="password" type="password" label="পাসওয়ার্ড" minLength={6} autoComplete={reg ? "new-password" : "current-password"} />
          {reg && (
            <>
              <Field n="confirm" type="password" label="পাসওয়ার্ড নিশ্চিত করুন" autoComplete="new-password" />
              <Field n="school" label="বিদ্যালয়" />
              <div className="grid grid-cols-2 gap-3">
                <Field n="district" label="জেলা" />
                <Field n="year" type="number" label="SSC পাসের বছর" defaultValue={2025} />
              </div>
              <label className="block text-sm">
                <span className="mb-1.5 block font-medium">গ্রুপ</span>
                <select name="group" required defaultValue="" className="input">
                  <option value="" disabled>নির্বাচন করুন</option>
                  <option>বিজ্ঞান</option>
                  <option>ব্যবসায় শিক্ষা</option>
                  <option>মানবিক</option>
                </select>
              </label>
              <label className="flex items-start gap-2.5 text-sm text-muted">
                <input type="checkbox" name="terms" required className="mt-1.5" />
                আমি শর্তাবলী ও গোপনীয়তা নীতিতে সম্মত। আমার প্রোফাইল শুরুতে শুধু আমার কাছেই দৃশ্যমান থাকবে।
              </label>
            </>
          )}
          {msg && <p role="alert" className={`text-sm font-medium ${msg.ok ? "text-brand" : "text-red-600"}`}>{msg.text}</p>}
          <button className="btn btn-primary w-full" disabled={busy}>
            {busy ? "অপেক্ষা করুন…" : reg ? "অ্যাকাউন্ট খুলুন" : "লগইন"}
          </button>
          {!reg && (
            <button type="button" onClick={reset} className="text-sm text-muted underline underline-offset-4 hover:text-ink">
              পাসওয়ার্ড ভুলে গেছেন?
            </button>
          )}
        </form>
        <p className="mt-6 border-t border-line pt-5 text-sm text-muted">
          {reg ? "আগে থেকেই অ্যাকাউন্ট আছে? " : "নতুন সদস্য? "}
          <Link href={reg ? "/login" : "/register"} className="font-semibold text-ink underline underline-offset-4">
            {reg ? "লগইন করুন" : "যোগ দিন"}
          </Link>
        </p>
      </div>
    </div>
  );
}
