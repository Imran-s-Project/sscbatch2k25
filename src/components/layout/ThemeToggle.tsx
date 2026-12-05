"use client";
import { Moon, Sun } from "lucide-react";
import { buttonClass } from "../ui/Button";

/**
 * Switches between light and dark. The icon is picked by CSS (`dark:` variants), so the server-rendered button is
 * already right and nothing flashes. The choice is remembered in localStorage; the boot script in layout.tsx applies it
 * before the first paint.
 */
export default function ThemeToggle() {
  const toggle = () => {
    const root = document.documentElement;
    const dark = !root.classList.contains("dark");
    root.classList.toggle("dark", dark);
    try {
      localStorage.setItem("theme", dark ? "dark" : "light");
    } catch {
      /* private mode: the choice just lasts for this visit */
    }
  };
  return (
    <button type="button" onClick={toggle} aria-label="থিম পরিবর্তন করুন" title="থিম পরিবর্তন করুন" className={buttonClass({ variant: "ghost", iconOnly: true })}>
      <Moon className="size-[1.2rem] dark:hidden" aria-hidden />
      <Sun className="hidden size-[1.2rem] dark:block" aria-hidden />
    </button>
  );
}
