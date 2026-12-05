"use client";
import { ExternalLink, KeyRound } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { CopyButton } from "@/components/ui/CopyButton";
import { useAuth } from "@/lib/auth-context";
import { CONSOLE_DATA_URL, CONSOLE_RULES_URL } from "@/lib/config";

/**
 * What a signed-in person without a staff role sees at /admin. It doubles as the first-admin guide: the site has no
 * back-door, so the very first super admin is written into the database by hand, once, in the Firebase Console.
 */
export default function NoAccess() {
  const auth = useAuth();
  const uid = auth.user?.uid ?? "";
  return (
    <div className="container-narrow py-12">
      <div className="card card-pad">
        <span className="grid size-12 place-items-center rounded-2xl bg-brand-soft text-brand">
          <KeyRound className="size-6" aria-hidden />
        </span>
        <h1 className="h1 mt-4">এই অ্যাকাউন্টে অ্যাডমিন ভূমিকা নেই</h1>
        <p className="lead mt-2">অ্যাডমিন প্যানেল শুধু ব্যাচের অ্যাডমিনদের জন্য। আপনি অ্যাডমিন হলে নিচের নির্দেশ মেনে প্রথম সুপার অ্যাডমিন তৈরি করুন। অন্য কেউ হলে ড্যাশবোর্ডে ফিরে যান।</p>

        <h2 className="h2 mt-8">প্রথম সুপার অ্যাডমিন বানানোর নিয়ম</h2>
        <p className="mt-1 text-muted">এটি শুধু একবারই করতে হয়। এরপর বাকি সবাইকে এই প্যানেল থেকেই ভূমিকা দেওয়া যাবে।</p>

        <div className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl bg-surface-2 px-4 py-3">
          <div className="min-w-0 flex-1">
            <p className="text-xs text-faint">আপনার UID</p>
            <p className="break-all font-mono text-sm font-bold" dir="ltr">
              {uid || "—"}
            </p>
          </div>
          {uid && <CopyButton text={uid} label="UID কপি করুন" />}
        </div>

        <ol className="mt-5 grid gap-3 text-[0.98rem]">
          <li>
            প্রথমে Firestore নিয়ম ডিপ্লয় করা আছে কি না দেখে নিন:{" "}
            <a href={CONSOLE_RULES_URL} target="_blank" rel="noopener noreferrer" className="font-semibold text-brand underline underline-offset-4">
              Rules পাতা
            </a>
            । (প্রজেক্টের <code className="rounded bg-surface-2 px-1.5">firestore.rules</code> ফাইলের লেখা সেখানে থাকতে হবে।)
          </li>
          <li>Firebase Console-এ Firestore Database খুলে Data ট্যাবে যান, তারপর <b>Start collection</b> চাপুন।</li>
          <li>
            Collection ID লিখুন <code className="rounded bg-surface-2 px-1.5">roles</code>। Document ID হিসেবে উপরের UID-টি বসান।
          </li>
          <li>
            একটি ফিল্ড দিন: নাম <code className="rounded bg-surface-2 px-1.5">role</code>, ধরন <b>string</b>, মান <code className="rounded bg-surface-2 px-1.5">superAdmin</code>। সংরক্ষণ করুন।
          </li>
          <li>এই পাতাটি রিলোড করুন। অ্যাডমিন প্যানেল খুলে যাবে। এরপর “সদস্য” পাতায় নিজের অ্যাকাউন্টটিও অনুমোদন করে নিন।</li>
        </ol>

        <div className="mt-6 flex flex-wrap gap-3">
          <Button href={CONSOLE_DATA_URL} target="_blank" rel="noopener noreferrer" iconRight={ExternalLink}>
            Firestore Data খুলুন
          </Button>
          <Button href="/dashboard" variant="outline">
            ড্যাশবোর্ডে ফিরুন
          </Button>
          <Button variant="ghost" onClick={() => void auth.refresh()}>
            আবার পরীক্ষা করুন
          </Button>
        </div>
      </div>
    </div>
  );
}
