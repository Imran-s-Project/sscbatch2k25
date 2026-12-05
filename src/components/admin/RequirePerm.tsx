"use client";
import { ShieldAlert } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { useAuth } from "@/lib/auth-context";
import type { Perm } from "@/lib/roles";

/** Shows its children only to staff whose role allows `perm`. (The security rules enforce the same table; this just keeps the screen honest.) */
export default function RequirePerm({ perm, children }: { perm: Perm; children: ReactNode }) {
  const auth = useAuth();
  if (auth.can(perm)) return <>{children}</>;
  return (
    <EmptyState icon={ShieldAlert} title="এই অংশে আপনার প্রবেশাধিকার নেই" action={<Button href="/admin" variant="outline">সারসংক্ষেপে ফিরুন</Button>}>
      আপনার ভূমিকায় এই কাজ যুক্ত নেই। দরকার হলে সুপার অ্যাডমিনকে বলুন।
    </EmptyState>
  );
}
