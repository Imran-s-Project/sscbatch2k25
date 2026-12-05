"use client";
import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { Button } from "./Button";

/** Copies `text` to the clipboard and says so. */
export function CopyButton({ text, label = "কপি করুন", size = "sm" }: { text: string; label?: string; size?: "sm" | "md" }) {
  const [done, setDone] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const area = document.createElement("textarea"); // older browsers and insecure origins
      area.value = text;
      document.body.appendChild(area);
      area.select();
      document.execCommand("copy");
      area.remove();
    }
    setDone(true);
    setTimeout(() => setDone(false), 1800);
  };
  return (
    <Button type="button" size={size} variant="soft" icon={done ? Check : Copy} onClick={copy} aria-live="polite">
      {done ? "কপি হয়েছে" : label}
    </Button>
  );
}
