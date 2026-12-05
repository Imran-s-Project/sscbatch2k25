import { toBn } from "./format";

/** About how many minutes a text takes to read (Bengali readers manage roughly 180 words a minute). Never less than one. */
export function readingMinutes(text: string, wordsPerMinute = 180): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / wordsPerMinute));
}

export const readingLabel = (text: string) => `${toBn(readingMinutes(text))} মিনিটের পাঠ`;
