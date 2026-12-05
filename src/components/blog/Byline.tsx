import { dhaka } from "@/lib/format";
import { readingLabel } from "@/lib/reading";

/** Author, date and reading time under a post's title, spaced apart instead of separated by symbols. */
export default function Byline({ author, date, body, className = "" }: { author?: string; date?: string; body: string; className?: string }) {
  return (
    <p className={`flex flex-wrap gap-x-4 gap-y-1 text-sm text-faint ${className}`}>
      {author && <span className="font-semibold text-muted">{author}</span>}
      {date && <time dateTime={date}>{dhaka(date)}</time>}
      <span>{readingLabel(body)}</span>
    </p>
  );
}
