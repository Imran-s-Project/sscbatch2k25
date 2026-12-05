"use client";
import { Home, RotateCw, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";
import { Button, buttonClass } from "@/components/ui/Button";

/** What a visitor sees when a page crashes: one plain sentence and two ways forward. The details go to the console only. */
export default function ErrorView({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <div className="container-narrow grid justify-items-center gap-4 py-20 text-center">
      <span className="grid size-16 place-items-center rounded-2xl bg-bad-soft text-bad">
        <TriangleAlert className="size-8" aria-hidden />
      </span>
      <h1 className="h1">পাতাটি খুলতে সমস্যা হয়েছে</h1>
      <p className="max-w-md text-muted">কোথাও একটা ভুল হয়ে গেছে, আপনার কোনো তথ্য হারায়নি। আবার চেষ্টা করুন, না হলে হোম পেজে ফিরে যান।</p>
      <div className="mt-2 flex flex-wrap justify-center gap-3">
        <Button icon={RotateCw} onClick={reset}>
          আবার চেষ্টা করুন
        </Button>
        <Link href="/" className={buttonClass({ variant: "outline" })}>
          <Home className="size-[1.15em]" aria-hidden />
          হোম পেজে যান
        </Link>
      </div>
    </div>
  );
}
