"use client";
import type { ReactNode } from "react";
import { AuthProvider } from "@/lib/auth-context";
import { ConfirmProvider } from "./ui/Confirm";
import { ToastProvider } from "./ui/Toast";

/** Everything that needs React context for the whole site: who is signed in, toasts, and confirmation dialogs. */
export default function Providers({ children }: { children: ReactNode }) {
  return (
    <AuthProvider>
      <ToastProvider>
        <ConfirmProvider>{children}</ConfirmProvider>
      </ToastProvider>
    </AuthProvider>
  );
}
