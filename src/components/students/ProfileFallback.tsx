"use client";
import { ArrowLeft, LockKeyhole, PencilLine } from "lucide-react";
import Link from "next/link";
import ProfileCard from "@/components/profile/ProfileCard";
import { Button } from "@/components/ui/Button";
import { Callout } from "@/components/ui/Callout";
import { EmptyState, ErrorState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Skeleton";
import { useAuth } from "@/lib/auth-context";
import type { Profile } from "@/lib/types";
import { useAsync } from "@/lib/use-async";

/**
 * Shown when the server could not show a profile: it is not public, it does not exist, or the server could not reach the
 * database. A signed-in person may still be allowed to see it (their own profile, or a "members only" profile if they are a member),
 * so the browser asks Firestore itself; the security rules give the answer. A profile that is hidden and one that does not exist look the same.
 */
export default function ProfileFallback({ id, failed }: { id: string; failed: boolean }) {
  const auth = useAuth();
  const profile = useAsync<Profile | null>(
    async () => {
      const [{ doc, getDoc }, { dbClient }, { plain }] = await Promise.all([import("firebase/firestore"), import("@/lib/firebase"), import("@/lib/db")]);
      const snap = await getDoc(doc(dbClient(), "publicProfiles", id));
      return snap.exists() ? plain<Profile>(snap) : null;
    },
    `profile:${id}:${auth.user?.uid ?? ""}`,
    auth.signedIn && !auth.loading,
  );

  if (auth.loading || (auth.signedIn && profile.loading)) {
    return (
      <div className="mx-auto w-full max-w-md" aria-busy="true" aria-label="প্রোফাইল আনা হচ্ছে">
        <Skeleton className="h-[30rem] rounded-[1.6rem]" />
      </div>
    );
  }

  const denied = (profile.error as { code?: string } | undefined)?.code === "permission-denied";
  if (auth.signedIn && profile.error != null && !denied) return <ErrorState error={profile.error} onRetry={profile.reload} />;

  if (profile.data) {
    const mine = profile.data.id === auth.user?.uid;
    return (
      <div className="grid gap-5">
        {mine && (
          <Callout tone="info" title="এটি আপনার নিজের প্রোফাইল" action={<Button href="/dashboard/profile" size="sm" variant="outline" icon={PencilLine}>প্রোফাইল সম্পাদনা</Button>}>
            {profile.data.verified ? "আপনি যেভাবে সেট করেছেন, সেই অনুযায়ী অন্যরা এটি দেখতে পায়।" : "অ্যাডমিন যাচাই করলে এটি শিক্ষার্থীর তালিকায় উঠবে।"}
          </Callout>
        )}
        <ProfileCard profile={profile.data} />
      </div>
    );
  }

  if (failed && !auth.signedIn) return <ErrorState title="প্রোফাইল এখন আনা যাচ্ছে না" error={new Error("unavailable")} />;

  return (
    <EmptyState
      icon={LockKeyhole}
      title="এই প্রোফাইলটি দেখা যাচ্ছে না"
      action={
        auth.signedIn ? (
          <Button href="/students" variant="outline" icon={ArrowLeft}>
            তালিকায় ফিরুন
          </Button>
        ) : (
          <Link href={`/login?next=/students/${id}`} className="btn btn-primary">
            লগইন করুন
          </Link>
        )
      }
    >
      {auth.signedIn
        ? "প্রোফাইলটি নেই, অথবা মালিক এটি শুধু নিজের জন্য বা যাচাইকৃত সদস্যদের জন্য রেখেছেন।"
        : "প্রোফাইলটি নেই, অথবা মালিক এটি শুধু যাচাইকৃত সদস্যদের জন্য রেখেছেন। সদস্য হলে লগইন করে দেখুন।"}
    </EmptyState>
  );
}
