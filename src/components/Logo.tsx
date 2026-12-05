type MarkProps = { size?: number; draw?: boolean; invert?: boolean };

export function Mark({ size = 40, draw = false, invert = false }: MarkProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <rect x="4" y="4" width="56" height="56" rx="16" fill={invert ? "var(--brand-ink)" : "var(--brand)"} />
      <path
        className={draw ? "draw" : undefined}
        pathLength={1}
        d="M24 17v30M24 32l14-14M30 28l10 19"
        stroke={invert ? "var(--brand)" : "var(--brand-ink)"}
        strokeWidth="4.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M40 11l8 4.5-8 4.5-8-4.5z" fill="var(--accent)" />
    </svg>
  );
}

export function Logo({ size = 36 }: { size?: number }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <Mark size={size} />
      <span className="text-[15px] font-extrabold leading-none tracking-[.12em]">
        SSC BATCH <span className="text-brand">2K25</span>
      </span>
    </span>
  );
}
