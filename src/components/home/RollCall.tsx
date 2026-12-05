import { ChevronRight, PencilLine } from "lucide-react";
import Link from "next/link";
import type { CSSProperties } from "react";
import { Avatar } from "@/components/ui/Avatar";
import { num, sl, toBn } from "@/lib/format";
import type { DirectoryEntry } from "@/lib/types";

const ROWS = 5;
const row = (i: number) => ({ "--i": i }) as CSSProperties;

/**
 * The home page's roll-call register. It lists the latest real names (by order of registration) and ends with an empty line
 * where the visitor's own name goes. Rows fill in one after another when the page opens: the one orchestrated motion of the site.
 */
export default function RollCall({ recent, firstSerial, total }: { recent: DirectoryEntry[]; firstSerial: number; total: number }) {
  const next = firstSerial + recent.length;
  const blanks = Math.max(0, ROWS - recent.length - 1);
  return (
    <section aria-label="হাজিরা খাতা" className="register">
      <div className="flex items-center justify-between border-b border-line bg-surface-2 px-4 py-2.5 text-sm">
        <h2 className="font-bold">হাজিরা খাতা</h2>
        <span className="text-muted">{total > 0 ? `খাতায় ${num(total)} জন` : "খাতা এখনো ফাঁকা"}</span>
      </div>

      {recent.map((e, i) => (
        <Link key={e.id} href={`/students/${e.id}`} className="register-row row-fill" style={row(i)}>
          <span className="register-sl">{sl(firstSerial + i)}</span>
          <span className="flex min-w-0 items-center gap-3">
            <Avatar name={e.name} src={e.photoUrl} size={36} />
            <span className="min-w-0">
              <span className="block truncate font-semibold">{e.name}</span>
              <span className="block truncate text-sm text-muted">{[e.group, e.district].filter(Boolean).join(", ")}</span>
            </span>
          </span>
          <span className="text-sm text-faint">{e.roll ? `রোল ${toBn(e.roll)}` : ""}</span>
        </Link>
      ))}

      <Link href="/register" className="register-row row-fill group" style={row(recent.length)}>
        <span className="register-sl">{sl(next)}</span>
        <span className="flex min-w-0 items-center gap-2.5 py-2">
          <span className="inline-flex items-center gap-2 border-b-2 border-dashed border-line-strong pb-0.5 font-semibold text-brand group-hover:border-brand">
            <PencilLine className="size-4" aria-hidden />
            {recent.length ? "আপনার নামটি এখানে লিখুন" : "প্রথম নামটি আপনার হতে পারে"}
          </span>
        </span>
        <ChevronRight className="size-4 text-faint" aria-hidden />
      </Link>

      {Array.from({ length: blanks }, (_, i) => (
        <div key={i} aria-hidden="true" className="register-row row-fill min-h-[3.4rem]" style={row(recent.length + 1 + i)}>
          <span className="register-sl">{sl(next + 1 + i)}</span>
          <span />
          <span />
        </div>
      ))}
    </section>
  );
}
