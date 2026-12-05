"use client";
import { useEffect, useState, type ChangeEvent } from "react";
import { useRouter } from "next/navigation";
import { onAuthStateChanged, sendEmailVerification, signOut, type User } from "firebase/auth";
import { doc, getDoc, updateDoc } from "firebase/firestore";
import { authClient, dbClient } from "@/lib/firebase";

type Profile = { name?: string; school?: string; district?: string; group?: string; passingYear?: number; bio?: string; photoUrl?: string; visibility?: string };
const STATUS: Record<string, string> = { pending: "অনুমোদনের অপেক্ষায়", verified: "যাচাইকৃত", rejected: "প্রত্যাখ্যাত", suspended: "স্থগিত" };
const KEYS = ["name", "school", "district", "group", "passingYear", "bio", "photoUrl"] as const;

export default function Dashboard() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [status, setStatus] = useState("pending");
  const [p, setP] = useState<Profile>({});
  const [note, setNote] = useState("");

  useEffect(
    () =>
      onAuthStateChanged(authClient(), async (u) => {
        if (!u) return router.replace("/login");
        const [account, profile] = await Promise.all([
          getDoc(doc(dbClient(), "users", u.uid)),
          getDoc(doc(dbClient(), "publicProfiles", u.uid)),
        ]);
        setStatus(account.data()?.status ?? "pending");
        setP((profile.data() ?? {}) as Profile);
        setUser(u);
      }),
    [router],
  );

  async function save(patch: Partial<Profile>) {
    if (!user) return;
    try {
      await updateDoc(doc(dbClient(), "publicProfiles", user.uid), patch);
      setP((x) => ({ ...x, ...patch }));
      setNote("সংরক্ষিত হয়েছে।");
    } catch {
      setNote("সংরক্ষণ করা যায়নি।");
    }
  }

  async function upload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    setNote("ছবি আপলোড হচ্ছে…");
    const body = new FormData();
    body.set("file", file);
    const res = await fetch("/api/upload", { method: "POST", headers: { Authorization: `Bearer ${await user.getIdToken()}` }, body });
    const json = await res.json().catch(() => ({}));
    if (res.ok) await save({ photoUrl: json.url });
    else setNote(json.error ?? "আপলোড করা যায়নি।");
  }

  if (!user)
    return (
      <div className="mx-auto max-w-3xl space-y-4 px-5 py-10" aria-busy="true">
        <div className="skeleton h-20" />
        <div className="skeleton h-28" />
        <div className="skeleton h-72" />
      </div>
    );

  const pct = Math.round((KEYS.filter((k) => p[k]).length / KEYS.length) * 100);

  return (
    <div className="mx-auto max-w-3xl space-y-5 px-5 py-10">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-sm text-muted">স্বাগতম</p>
          <h1 className="text-2xl font-bold">{user.displayName ?? "সদস্য"}</h1>
        </div>
        <button className="btn btn-ghost" onClick={() => signOut(authClient()).then(() => router.push("/"))}>লগআউট</button>
      </div>

      <section className="panel grid gap-6 p-6 sm:grid-cols-2">
        <div>
          <p className="text-sm text-muted">অ্যাকাউন্টের অবস্থা</p>
          <span className="badge mt-2">{STATUS[status] ?? status}</span>
        </div>
        <div>
          <div className="flex justify-between text-sm"><span className="text-muted">প্রোফাইল সম্পূর্ণতা</span><b>{pct}%</b></div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-line">
            <div className="h-full rounded-full bg-brand transition-[width] duration-700" style={{ width: `${pct}%` }} />
          </div>
        </div>
      </section>

      {!user.emailVerified && (
        <section className="panel flex flex-wrap items-center justify-between gap-3 p-5">
          <p className="text-sm">আপনার ইমেইল এখনো যাচাই করা হয়নি।</p>
          <button className="btn btn-ghost" onClick={() => sendEmailVerification(user).then(() => setNote("যাচাইকরণ ইমেইল পাঠানো হয়েছে।"))}>
            আবার পাঠান
          </button>
        </section>
      )}

      <form
        className="panel grid gap-5 p-6"
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          save({ bio: String(f.get("bio")), visibility: String(f.get("visibility")) });
        }}
      >
        <div className="flex items-center gap-4">
          {p.photoUrl ? <img src={p.photoUrl} alt="" className="size-16 rounded-full object-cover" /> : <div className="skeleton size-16 rounded-full" />}
          <label className="btn btn-ghost cursor-pointer">
            ছবি আপলোড
            <input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={upload} />
          </label>
        </div>
        <label className="block text-sm">
          <span className="mb-1.5 block font-medium">পরিচিতি</span>
          <textarea name="bio" defaultValue={p.bio} maxLength={500} rows={4} className="input h-auto py-3" />
        </label>
        <label className="block text-sm">
          <span className="mb-1.5 block font-medium">প্রোফাইল দৃশ্যমানতা</span>
          <select name="visibility" defaultValue={p.visibility ?? "private"} className="input">
            <option value="private">শুধু আমি</option>
            <option value="members">ইমেইল যাচাইকৃত সদস্যরা</option>
            <option value="public">সবাই</option>
          </select>
        </label>
        <div className="flex items-center gap-4">
          <button className="btn btn-primary">সংরক্ষণ করুন</button>
          <span className="text-sm text-muted" role="status">{note}</span>
        </div>
      </form>
    </div>
  );
}
