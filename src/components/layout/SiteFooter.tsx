import Link from "next/link";
import { SITE_NAME, TAGLINE } from "@/lib/config";
import { NAV } from "@/lib/constants";
import { toBn } from "@/lib/format";
import { getSettings } from "@/lib/server-data";
import { LogoMark } from "./Logo";

const ACCOUNT = [
  { href: "/login", label: "লগইন" },
  { href: "/register", label: "নাম লেখান" },
  { href: "/dashboard", label: "আমার ড্যাশবোর্ড" },
] as const;

const linkClass = "inline-flex min-h-9 items-center text-muted hover:text-ink";

/** Server-rendered: contact details come from the site settings that admins edit, and refresh on their own every few minutes. */
export default async function SiteFooter() {
  const { data } = await getSettings();
  const { email, phone, address, hours, facebook } = data.contact;
  const hasContact = !!(email || phone || address || hours || facebook);

  return (
    <footer className="mt-8 border-t border-line bg-surface">
      <div className="container-page grid gap-10 py-12 md:grid-cols-[1.4fr_1fr_1fr_1.3fr]">
        <div className="max-w-sm">
          <Link href="/" className="inline-flex items-center gap-2.5" aria-label={`${SITE_NAME}, হোম পেজ`}>
            <LogoMark className="size-10" />
            <span className="text-lg font-extrabold leading-none">
              SSC Batch <span className="text-brand">2K25</span>
            </span>
          </Link>
          <p className="mt-4 text-muted">{TAGLINE}</p>
        </div>

        <nav aria-label="সাইটের পাতা">
          <h2 className="mb-2 text-base font-bold">সাইট</h2>
          <ul>
            {NAV.map((n) => (
              <li key={n.href}>
                <Link href={n.href} className={linkClass}>
                  {n.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <nav aria-label="অ্যাকাউন্ট">
          <h2 className="mb-2 text-base font-bold">অ্যাকাউন্ট</h2>
          <ul>
            {ACCOUNT.map((n) => (
              <li key={n.href}>
                <Link href={n.href} className={linkClass}>
                  {n.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div>
          <h2 className="mb-2 text-base font-bold">যোগাযোগ</h2>
          {hasContact ? (
            <ul className="grid gap-1 text-muted">
              {email && (
                <li>
                  <a href={`mailto:${email}`} className={linkClass}>
                    {email}
                  </a>
                </li>
              )}
              {phone && (
                <li>
                  <a href={`tel:${phone.replace(/\s+/g, "")}`} className={linkClass}>
                    {phone}
                  </a>
                </li>
              )}
              {address && <li>{address}</li>}
              {hours && <li>{hours}</li>}
              {facebook && (
                <li>
                  <a href={facebook} target="_blank" rel="noopener noreferrer" className={linkClass}>
                    ফেসবুক পেজ
                  </a>
                </li>
              )}
            </ul>
          ) : (
            <p className="text-muted">
              প্রশ্ন বা পরামর্শ থাকলে{" "}
              <Link href="/contact" className="font-semibold text-brand underline underline-offset-4">
                যোগাযোগ পাতা
              </Link>{" "}
              থেকে লিখুন।
            </p>
          )}
        </div>
      </div>

      <div className="border-t border-line">
        <p className="container-page py-5 text-sm text-faint">
          © {toBn(new Date().getFullYear())} {SITE_NAME}। ব্যাচের সদস্যদের জন্য, ব্যাচের সদস্যদের তৈরি।
        </p>
      </div>
    </footer>
  );
}
