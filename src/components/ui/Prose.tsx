import type { ReactNode } from "react";

const TOKEN = /\[([^\]]{1,200})\]\((https?:\/\/[^\s)]{1,500})\)|\*\*([^*]{1,200})\*\*/g;

function inline(text: string): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(TOKEN)) {
    const at = m.index ?? 0;
    out.push(text.slice(last, at));
    out.push(
      m[2] ? (
        <a key={at} href={m[2]} target="_blank" rel="noopener noreferrer nofollow">
          {m[1]}
        </a>
      ) : (
        <strong key={at}>{m[3]}</strong>
      ),
    );
    last = at + m[0].length;
  }
  out.push(text.slice(last));
  return out;
}

/**
 * Renders plain text with a tiny, safe subset of Markdown (it never injects HTML).
 * Blocks are separated by a blank line: "## heading", "- list", "1. numbered", "> quote", "**bold**", "[text](https://link)".
 */
export default function Prose({ text, className = "" }: { text: string; className?: string }) {
  const blocks = text.replace(/\r\n/g, "\n").trim().split(/\n{2,}/);
  return (
    <div className={`prose-bn ${className}`}>
      {blocks.map((b, i) => {
        if (b.startsWith("## ")) return <h2 key={i}>{inline(b.slice(3))}</h2>;
        if (b.startsWith("### ")) return <h3 key={i} className="text-lg">{inline(b.slice(4))}</h3>;
        if (b.startsWith("> ")) return <blockquote key={i}>{inline(b.replace(/^> ?/gm, ""))}</blockquote>;
        if (/^- /.test(b)) return <ul key={i}>{b.split("\n").map((l, j) => <li key={j}>{inline(l.replace(/^- /, ""))}</li>)}</ul>;
        if (/^\d+\. /.test(b)) return <ol key={i} className="list-decimal pl-[1.4em]">{b.split("\n").map((l, j) => <li key={j}>{inline(l.replace(/^\d+\. /, ""))}</li>)}</ol>;
        return <p key={i} className="whitespace-pre-line">{inline(b)}</p>;
      })}
    </div>
  );
}
