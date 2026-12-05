"use client";
import { Camera, KeyRound, Save, Trash2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { ProfileFields, VisibilityField, formFromProfile, type ProfileForm } from "@/components/profile/ProfileFields";
import ProfileCard from "@/components/profile/ProfileCard";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Callout } from "@/components/ui/Callout";
import { FileDrop } from "@/components/ui/FileDrop";
import { useToast } from "@/components/ui/Toast";
import { useAuth } from "@/lib/auth-context";
import { refreshPublic } from "@/lib/db";
import { explain } from "@/lib/errors";
import { authClient, dbClient } from "@/lib/firebase";
import { fromBn } from "@/lib/format";
import { checkImageFile } from "@/lib/image";
import type { Profile } from "@/lib/types";
import { useUpload } from "@/lib/use-upload";
import { validateProfile, type Errors, type ProfileWrite } from "@/lib/validators";
import { doc, serverTimestamp, setDoc, updateDoc } from "firebase/firestore";
import { sendPasswordResetEmail, updateProfile } from "firebase/auth";

/** Edit your profile and watch the ID card change as you type. Nothing is saved until you press the save button. */
export default function ProfileEditor() {
  const auth = useAuth();
  const toast = useToast();
  const uploader = useUpload();
  const formRef = useRef<HTMLFormElement>(null);

  const uid = auth.user?.uid ?? "";
  const suspended = auth.account?.status === "suspended";
  const saved = useMemo(() => ({ ...formFromProfile(auth.profile), photoUrl: auth.profile?.photoUrl ?? "" }), [auth.profile]);
  const [draft, setDraft] = useState<(ProfileForm & { photoUrl: string }) | null>(null);
  const form = draft ?? saved;
  const [errors, setErrors] = useState<Errors<keyof ProfileWrite>>({});
  const [busy, setBusy] = useState(false);
  const [resetting, setResetting] = useState(false);

  const dirty = draft !== null && JSON.stringify(draft) !== JSON.stringify(saved);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const change = <K extends keyof ProfileForm>(key: K, value: ProfileForm[K]) => {
    setDraft((d) => ({ ...(d ?? saved), [key]: value }));
    if (errors[key as keyof ProfileWrite]) setErrors((x) => ({ ...x, [key]: undefined }));
  };
  const setPhoto = (photoUrl: string) => setDraft((d) => ({ ...(d ?? saved), photoUrl }));

  const pickPhoto = async (file: File) => {
    const problem = checkImageFile(file);
    if (problem) return toast.error(problem);
    try {
      const { url } = await uploader.upload(file, { square: true, maxSide: 800 });
      setPhoto(url);
      toast.success("ছবি আপলোড হয়েছে। সংরক্ষণ করতে ভুলবেন না");
    } catch (e) {
      toast.error(explain(e).message);
    }
  };

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (busy || !auth.user) return;
    const checked = validateProfile({ ...form });
    setErrors(checked.errors);
    if (!checked.ok) {
      setTimeout(() => formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(), 0);
      return;
    }
    setBusy(true);
    try {
      const ref = doc(dbClient(), "publicProfiles", uid);
      if (auth.profile) await updateDoc(ref, { ...checked.value, updatedAt: serverTimestamp() });
      else await setDoc(ref, { ...checked.value, verified: false, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
      await updateProfile(auth.user, { displayName: checked.value.name }).catch(() => undefined);
      const now = new Date().toISOString();
      auth.setProfile({ ...(auth.profile ?? { id: uid, verified: false, createdAt: now }), ...checked.value, id: uid, updatedAt: now } as Profile);
      setDraft(null);
      toast.success("প্রোফাইল সংরক্ষণ হয়েছে");
      void refreshPublic("/", "/students", `/students/${uid}`);
    } catch (err) {
      toast.error(explain(err).message);
    } finally {
      setBusy(false);
    }
  };

  const sendReset = async () => {
    if (!auth.user?.email || resetting) return;
    setResetting(true);
    try {
      await sendPasswordResetEmail(authClient(), auth.user.email);
      toast.success("পাসওয়ার্ড বদলানোর লিংক ইমেইলে পাঠানো হয়েছে");
    } catch (err) {
      toast.error(explain(err).message);
    } finally {
      setResetting(false);
    }
  };

  const preview: Profile = {
    id: uid,
    name: form.name || "আপনার নাম",
    roll: fromBn(form.roll).trim() || undefined,
    school: form.school || undefined,
    district: form.district || undefined,
    group: form.group || undefined,
    passingYear: Number(fromBn(form.passingYear)) || undefined,
    bio: form.bio || undefined,
    college: form.college || undefined,
    facebook: form.facebook || undefined,
    photoUrl: form.photoUrl || undefined,
    visibility: form.visibility,
    verified: auth.profile?.verified ?? false,
  };

  return (
    <div className="grid gap-6">
      <div>
        <h1 className="h2">আমার প্রোফাইল</h1>
        <p className="mt-1 text-muted">এখানকার তথ্য দিয়েই ব্যাচের তালিকায় আপনার পরিচয়পত্র তৈরি হয়।</p>
      </div>
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_21rem]">
      <form ref={formRef} onSubmit={save} noValidate className="grid gap-6">
        {suspended && (
          <Callout tone="bad" title="স্থগিত অবস্থায় প্রোফাইল বদলানো যায় না">
            অ্যাডমিনের সাথে যোগাযোগ করুন।
          </Callout>
        )}

        <section className="card card-pad" aria-labelledby="photo">
          <h2 id="photo" className="h2">
            প্রোফাইল ছবি
          </h2>
          <div className="mt-4 flex flex-wrap items-center gap-5">
            <Avatar name={form.name} src={form.photoUrl} size={96} />
            <div className="grid gap-2">
              <FileDrop onFiles={([f]) => void pickPhoto(f)} disabled={uploader.busy || suspended} className="px-5 py-3">
                <span className="inline-flex items-center gap-2 font-semibold">
                  <Camera className="size-5 text-brand" aria-hidden />
                  {uploader.busy ? (uploader.progress ? `আপলোড হচ্ছে ${uploader.progress}%` : "ছবি তৈরি হচ্ছে…") : form.photoUrl ? "অন্য ছবি বেছে নিন" : "ছবি বেছে নিন"}
                </span>
              </FileDrop>
              {form.photoUrl && (
                <Button variant="ghost" size="sm" icon={Trash2} disabled={suspended} onClick={() => setPhoto("")}>
                  ছবিটি সরান
                </Button>
              )}
              <p className="text-sm text-muted">চেহারা স্পষ্ট দেখা যায় এমন ছবি দিন। ছবিটি আপনা থেকে বর্গাকার করে ছোট করা হয়।</p>
            </div>
          </div>
        </section>

        <section className="card card-pad" aria-labelledby="about">
          <h2 id="about" className="h2 mb-4">
            আপনার তথ্য
          </h2>
          <ProfileFields extra form={form} errors={errors} onChange={change} disabled={suspended} />
        </section>

        <section className="card card-pad" aria-labelledby="privacy">
          <h2 id="privacy" className="h2 mb-4">
            গোপনীয়তা
          </h2>
          <VisibilityField value={form.visibility} onChange={(v) => change("visibility", v)} disabled={suspended} />
        </section>

        {/* The bar only follows the screen once there is something to save; until then it rests at the end of the form instead of covering it. */}
        <div className={`${dirty ? "sticky-actions" : ""} flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface px-4 py-3 shadow-float`}>
          <p className="text-sm text-muted" aria-live="polite">
            {dirty ? "সংরক্ষণ না করা পরিবর্তন আছে।" : "সব পরিবর্তন সংরক্ষিত।"}
          </p>
          <Button type="submit" icon={Save} loading={busy} disabled={!dirty || suspended}>
            সংরক্ষণ করুন
          </Button>
        </div>

        <section className="card card-pad" aria-labelledby="account">
          <h2 id="account" className="h2">
            অ্যাকাউন্ট
          </h2>
          <p className="mt-2 text-muted">লগইন ইমেইল: <span className="font-semibold text-ink">{auth.user?.email}</span></p>
          <div className="mt-3">
            <Button variant="outline" icon={KeyRound} loading={resetting} onClick={sendReset}>
              পাসওয়ার্ড বদলানোর লিংক পাঠান
            </Button>
          </div>
        </section>
      </form>

      <aside className="xl:sticky xl:top-24" aria-label="প্রোফাইলের প্রিভিউ">
        <p className="mb-3 text-sm font-semibold text-muted">অন্যরা এভাবে দেখবে</p>
        <ProfileCard profile={preview} headingLevel={2} />
      </aside>
    </div>
    </div>
  );
}
