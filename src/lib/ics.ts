/** Builds an .ics calendar file (RFC 5545) for one event, so people can add it to the calendar on their phone. */
const pad = (n: number) => String(n).padStart(2, "0");
const stamp = (d: Date) => `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`;
const escape = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

/** A line may be at most 75 bytes; longer ones continue on the next line after a single space. */
export function fold(line: string): string {
  const enc = new TextEncoder();
  let out = "";
  let cur = "";
  let bytes = 0;
  for (const ch of line) {
    const size = enc.encode(ch).length;
    if (bytes + size > 75) {
      out += `${cur}\r\n`;
      cur = " ";
      bytes = 1;
    }
    cur += ch;
    bytes += size;
  }
  return out + cur;
}

export type IcsEvent = { id: string; title: string; description?: string; venue?: string; startsAt: string; hours?: number };

/** Returns the file text, or null when the start time is not a valid date. */
export function buildIcs(e: IcsEvent, now: Date = new Date()): string | null {
  const start = new Date(e.startsAt);
  if (Number.isNaN(+start)) return null;
  const end = new Date(+start + (e.hours ?? 2) * 3_600_000);
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//SSC Batch 2K25//BN",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:${e.id}@ssc-batch-2k25`,
    `DTSTAMP:${stamp(now)}`,
    `DTSTART:${stamp(start)}`,
    `DTEND:${stamp(end)}`,
    `SUMMARY:${escape(e.title)}`,
    e.description ? `DESCRIPTION:${escape(e.description)}` : "",
    e.venue ? `LOCATION:${escape(e.venue)}` : "",
    "END:VEVENT",
    "END:VCALENDAR",
  ].filter(Boolean);
  return `${lines.map(fold).join("\r\n")}\r\n`;
}
