"use client";
import { CheckCircle2, Send } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Field, Input, Textarea } from "@/components/ui/Field";
import { useToast } from "@/components/ui/Toast";
import { useAuth } from "@/lib/auth-context";
import { explain } from "@/lib/errors";
import { validateContact, type ContactInput, type Errors } from "@/lib/validators";

type Key = keyof ContactInput;
const LAST_SENT = "ssc-contact-at";
const WAIT_MS = 60_000;

/** The contact form. Anyone can send; staff read the messages in the admin area. A hidden field catches simple spam bots. */
export default function ContactForm() {
  const auth = useAuth();
  const toast = useToast();
  const formRef = useRef<HTMLFormElement>(null);
  const [typed, setTyped] = useState<Partial<Record<Key | "website", string>>>({});
  const [errors, setErrors] = useState<Errors<Key>>({});
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  // Signed-in people get their name and email filled in; anything they type wins.
  const autofill: Partial<Record<Key, string>> = { name: auth.profile?.name ?? auth.user?.displayName ?? "", email: auth.user?.email ?? "" };
  const value = (k: Key) => typed[k] ?? autofill[k] ?? "";
  const bind = (k: Key) => ({
    value: value(k),
    onChange: (e: { target: { value: string } }) => {
      setTyped((t) => ({ ...t, [k]: e.target.value }));
      if (errors[k]) setErrors((x) => ({ ...x, [k]: undefined }));
    },
    invalid: !!errors[k],
  });

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (typed.website) return setSent(true); // a bot filled the hidden field: pretend it worked
    let last = 0;
    try {
      last = Number(localStorage.getItem(LAST_SENT) ?? 0);
    } catch {
      /* storage blocked: skip the pause */
    }
    if (Date.now() - last < WAIT_MS) return toast.error("একটু আগেই একটি বার্তা পাঠিয়েছেন। এক মিনিট পরে আবার পাঠান।");

    const checked = validateContact({ name: value("name"), email: value("email"), subject: value("subject"), message: value("message") });
    if (!checked.ok) {
      setErrors(checked.errors);
      setTimeout(() => formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(), 0);
      return;
    }

    setBusy(true);
    try {
      const [{ addDoc, collection, serverTimestamp }, { dbClient }] = await Promise.all([import("firebase/firestore"), import("@/lib/firebase")]);
      await addDoc(collection(dbClient(), "supportMessages"), {
        ...checked.value,
        status: "new",
        createdAt: serverTimestamp(),
        ...(auth.user ? { uid: auth.user.uid } : {}),
      });
      try {
        localStorage.setItem(LAST_SENT, String(Date.now()));
      } catch {
        /* fine */
      }
      setSent(true);
    } catch (err) {
      toast.error(explain(err).message);
    } finally {
      setBusy(false);
    }
  };

  if (sent) {
    return (
      <div className="card card-pad grid justify-items-center gap-3 py-12 text-center" role="status">
        <span className="grid size-14 place-items-center rounded-2xl bg-ok-soft text-ok">
          <CheckCircle2 className="size-7" aria-hidden />
        </span>
        <h2 className="h2">বার্তা পাঠানো হয়েছে</h2>
        <p className="max-w-sm text-muted">অ্যাডমিন দেখে আপনার দেওয়া ইমেইলে জবাব দেবেন। একটু সময় লাগতে পারে।</p>
        <Button
          variant="outline"
          onClick={() => {
            setTyped({});
            setSent(false);
          }}
        >
          আরেকটি বার্তা লিখুন
        </Button>
      </div>
    );
  }

  return (
    <form ref={formRef} onSubmit={submit} noValidate className="card card-pad grid gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="আপনার নাম" error={errors.name} required>
          <Input autoComplete="name" maxLength={80} {...bind("name")} />
        </Field>
        <Field label="ইমেইল" error={errors.email} hint="জবাব এই ঠিকানায় যাবে।" required>
          <Input type="email" autoComplete="email" inputMode="email" maxLength={254} {...bind("email")} />
        </Field>
      </div>
      <Field label="বিষয়" error={errors.subject} required>
        <Input maxLength={120} placeholder="যেমন: প্রোফাইল যাচাইয়ের অনুরোধ" {...bind("subject")} />
      </Field>
      <Field label="বার্তা" error={errors.message} required>
        <Textarea rows={6} maxLength={2000} {...bind("message")} />
      </Field>
      {/* Honeypot: people never see or fill this; bots do. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>
          ওয়েবসাইট
          <input tabIndex={-1} autoComplete="off" value={typed.website ?? ""} onChange={(e) => setTyped((t) => ({ ...t, website: e.target.value }))} />
        </label>
      </div>
      <div className="flex justify-end">
        <Button type="submit" size="lg" icon={Send} loading={busy}>
          বার্তা পাঠান
        </Button>
      </div>
    </form>
  );
}
