/**
 * Looks at the first bytes of an upload to find out what it really is and how large it is.
 * A file name or a "Content-Type" header can say anything; the bytes cannot. Only JPEG, PNG and WebP pass.
 */
export type ImageInfo = { type: "jpeg" | "png" | "webp"; w: number; h: number };

const ascii = (b: Uint8Array, from: number, to: number) => String.fromCharCode(...b.subarray(from, to));
const u16be = (b: Uint8Array, i: number) => (b[i] << 8) | b[i + 1];
const u32be = (b: Uint8Array, i: number) => ((b[i] << 24) | (b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3]) >>> 0;

function png(b: Uint8Array): ImageInfo | null {
  if (b.length < 24 || ascii(b, 12, 16) !== "IHDR") return null;
  return { type: "png", w: u32be(b, 16), h: u32be(b, 20) };
}

function jpeg(b: Uint8Array): ImageInfo | null {
  let i = 2;
  while (i + 9 < b.length) {
    if (b[i] !== 0xff) {
      i++;
      continue;
    }
    const marker = b[i + 1];
    if (marker === 0xff) {
      i++; // padding byte
      continue;
    }
    // Start-of-frame markers carry the size (C4, C8 and CC are not frames).
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return { type: "jpeg", h: u16be(b, i + 5), w: u16be(b, i + 7) };
    }
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      i += 2; // markers without a length
      continue;
    }
    i += 2 + u16be(b, i + 2);
  }
  return null;
}

function webp(b: Uint8Array): ImageInfo | null {
  if (b.length < 30) return null;
  const kind = ascii(b, 12, 16);
  if (kind === "VP8 ") return { type: "webp", w: (b[26] | (b[27] << 8)) & 0x3fff, h: (b[28] | (b[29] << 8)) & 0x3fff };
  if (kind === "VP8L") {
    return { type: "webp", w: 1 + (((b[22] & 0x3f) << 8) | b[21]), h: 1 + (((b[24] & 0x0f) << 10) | (b[23] << 2) | ((b[22] & 0xc0) >> 6)) };
  }
  if (kind === "VP8X") {
    return { type: "webp", w: 1 + (b[24] | (b[25] << 8) | (b[26] << 16)), h: 1 + (b[27] | (b[28] << 8) | (b[29] << 16)) };
  }
  return null;
}

export function sniffImage(bytes: Uint8Array): ImageInfo | null {
  let info: ImageInfo | null = null;
  if (bytes.length > 12 && bytes[0] === 0x89 && ascii(bytes, 1, 4) === "PNG") info = png(bytes);
  else if (bytes.length > 12 && bytes[0] === 0xff && bytes[1] === 0xd8) info = jpeg(bytes);
  else if (bytes.length > 12 && ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 12) === "WEBP") info = webp(bytes);
  // The Firestore rules accept photo sizes from 1 to 10000 pixels.
  return info && info.w >= 1 && info.h >= 1 && info.w <= 10000 && info.h <= 10000 ? info : null;
}

/** Reads the hosted URLs from ImgBB's answer. Anything that is not an ImgBB link is thrown away. */
export function pickHostedUrls(json: unknown, allowed: RegExp): { url: string; thumb: string } | null {
  const data = (json as { data?: Record<string, unknown> } | null)?.data;
  if (!data) return null;
  const link = (v: unknown) => (typeof v === "string" && allowed.test(v) && v.length <= 300 ? v : null);
  const url = link(data.url) ?? link(data.display_url);
  if (!url) return null;
  const thumb = link((data.thumb as { url?: unknown } | undefined)?.url) ?? link((data.medium as { url?: unknown } | undefined)?.url) ?? url;
  return { url, thumb };
}
