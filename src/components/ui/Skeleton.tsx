/** A shimmering placeholder. Size it with Tailwind classes: <Skeleton className="h-6 w-40" />. */
export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`skeleton ${className}`} aria-hidden="true" />;
}

/** Placeholder rows for a list that is still loading. */
export function SkeletonList({ rows = 4, className = "", rowClassName = "h-16" }: { rows?: number; className?: string; rowClassName?: string }) {
  return (
    <div className={`grid gap-3 ${className}`} role="status" aria-label="লোড হচ্ছে">
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className={`w-full ${rowClassName}`} />
      ))}
    </div>
  );
}
