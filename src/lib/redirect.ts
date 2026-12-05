/** Pages that must never be the target of "go back to where you were": they would loop. */
const LOOPS = /^\/(login|register|forgot)(?:[/?#]|$)/;

/**
 * The page to open after login, taken from `?next=`. Only a path inside this site is accepted: anything that could
 * point to another website ("//evil.com", "/\evil.com", "https://…", control characters) falls back to the default.
 */
export function safeNext(raw: string | null | undefined, fallback = "/dashboard"): string {
  if (!raw || raw.length > 300) return fallback;
  if (raw[0] !== "/" || raw[1] === "/" || raw[1] === "\\") return fallback;
  if (/[\u0000-\u001f\u007f\\]/.test(raw)) return fallback;
  if (LOOPS.test(raw)) return fallback;
  return raw;
}
