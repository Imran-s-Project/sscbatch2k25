import Link from "next/link";

/** The batch mark: a "K" on Batch Blue with the amber tassel of a graduation cap. It follows the theme through CSS variables. */
export function LogoMark({ className = "size-9" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
      <rect x="4" y="4" width="56" height="56" rx="16" className="fill-brand" />
      <path d="M24 17v30M24 32l14-14M30 28l10 19" className="stroke-brand-ink" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M40 11l8 4.5-8 4.5-8-4.5z" className="fill-accent" />
    </svg>
  );
}

export default function Logo({ className = "", markClassName }: { className?: string; markClassName?: string }) {
  return (
    <Link href="/" className={`inline-flex items-center gap-2.5 rounded-lg ${className}`} aria-label="SSC Batch 2K25, হোম পেজ">
      <LogoMark className={markClassName} />
      <span className="text-[1.08rem] font-extrabold leading-none">
        SSC Batch <span className="text-brand">2K25</span>
      </span>
    </Link>
  );
}
