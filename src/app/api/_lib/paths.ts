/** Pages that may be refreshed on request. Everything else is ignored, so this endpoint cannot be used to poke around. */
const FIXED = new Set(["/", "/students", "/gallery", "/events", "/notices", "/blog", "/contact"]);
const DETAIL = /^\/(students|events|blog)\/[A-Za-z0-9_-]{1,128}$/;
export const MAX_PATHS = 8;

export function allowedPaths(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  const seen = new Set<string>();
  for (const p of input) {
    if (typeof p === "string" && (FIXED.has(p) || DETAIL.test(p))) seen.add(p);
    if (seen.size >= MAX_PATHS) break;
  }
  return [...seen];
}
