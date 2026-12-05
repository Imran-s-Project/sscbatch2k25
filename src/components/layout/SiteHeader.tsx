"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { NAV } from "@/lib/constants";
import Logo from "./Logo";
import { isActive } from "./nav";
import ThemeToggle from "./ThemeToggle";
import UserMenu from "./UserMenu";

/** Sticky top bar. On phones the main links move to the bottom tab bar, so the header only keeps the logo and the account. */
export default function SiteHeader() {
  const pathname = usePathname();
  return (
    <header className="site-header">
      <div className="container-page flex h-16 items-center gap-2">
        <Logo />
        <nav aria-label="প্রধান মেনু" className="ml-5 hidden items-center gap-0.5 lg:flex">
          {NAV.map((item) => (
            <Link key={item.href} href={item.href} className="navlink" aria-current={isActive(pathname, item.href) ? "page" : undefined}>
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-1.5">
          <ThemeToggle />
          <UserMenu />
        </div>
      </div>
    </header>
  );
}
