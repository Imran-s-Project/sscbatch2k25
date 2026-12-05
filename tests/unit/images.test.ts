import { describe, expect, it } from "vitest";
import { pickHostedUrls, sniffImage } from "@/app/api/_lib/images";
import { IMGBB_URL } from "@/lib/constants";

const bytes = (...parts: (number | number[])[]) => Uint8Array.from(parts.flat());
const be32 = (n: number) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
const be16 = (n: number) => [(n >> 8) & 255, n & 255];
const text = (s: string) => [...s].map((c) => c.charCodeAt(0));

const png = (w: number, h: number) => bytes([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], be32(13), text("IHDR"), be32(w), be32(h), [8, 6, 0, 0, 0]);
const jpeg = (w: number, h: number) =>
  bytes([0xff, 0xd8], [0xff, 0xe0], be16(16), new Array(14).fill(0), [0xff, 0xc0], be16(17), [8], be16(h), be16(w), [3, 1, 0x22, 0, 2, 0x11, 1, 3, 0x11, 1]);
const webpHeader = (chunk: string, body: number[]) => bytes(text("RIFF"), [0, 0, 0, 0], text("WEBP"), text(chunk), [0, 0, 0, 0], body);
const webpX = (w: number, h: number) => webpHeader("VP8X", [0, 0, 0, 0, (w - 1) & 255, ((w - 1) >> 8) & 255, ((w - 1) >> 16) & 255, (h - 1) & 255, ((h - 1) >> 8) & 255, ((h - 1) >> 16) & 255]);
const webpL = (w: number, h: number) => {
  const wm = w - 1;
  const hm = h - 1;
  // a real lossless file always has pixel data after these five bytes; the reader wants at least 30 bytes in all
  return webpHeader("VP8L", [0x2f, wm & 255, ((wm >> 8) & 0x3f) | ((hm & 3) << 6), (hm >> 2) & 255, (hm >> 10) & 0x0f, 0, 0, 0, 0, 0]);
};
const webpLossy = (w: number, h: number) => webpHeader("VP8 ", [0, 0, 0, 0x9d, 0x01, 0x2a, w & 255, (w >> 8) & 0x3f, h & 255, (h >> 8) & 0x3f]);

describe("sniffImage", () => {
  it("reads PNG size", () => {
    expect(sniffImage(png(640, 480))).toEqual({ type: "png", w: 640, h: 480 });
  });
  it("reads JPEG size past other segments", () => {
    expect(sniffImage(jpeg(1920, 1080))).toEqual({ type: "jpeg", w: 1920, h: 1080 });
  });
  it("reads all three WebP flavours", () => {
    expect(sniffImage(webpX(800, 600))).toEqual({ type: "webp", w: 800, h: 600 });
    expect(sniffImage(webpL(100, 50))).toEqual({ type: "webp", w: 100, h: 50 });
    expect(sniffImage(webpLossy(320, 240))).toEqual({ type: "webp", w: 320, h: 240 });
  });
  it("rejects files that only claim to be images", () => {
    expect(sniffImage(new TextEncoder().encode("GIF89a......................"))).toBeNull();
    expect(sniffImage(new TextEncoder().encode("<svg xmlns='http://www.w3.org/2000/svg'></svg>"))).toBeNull();
    expect(sniffImage(new TextEncoder().encode("<?php system($_GET['x']); ?>"))).toBeNull();
    expect(sniffImage(new Uint8Array(0))).toBeNull();
    expect(sniffImage(bytes([0xff, 0xd8, 0xff]))).toBeNull();
  });
  it("rejects absurd dimensions", () => {
    expect(sniffImage(png(0, 10))).toBeNull();
    expect(sniffImage(png(10001, 10))).toBeNull();
    expect(sniffImage(png(10000, 10000))).toEqual({ type: "png", w: 10000, h: 10000 });
  });
});

describe("pickHostedUrls", () => {
  const ok = { data: { url: "https://i.ibb.co/abc/photo.jpg", thumb: { url: "https://i.ibb.co/abc/thumb.jpg" } } };
  it("takes the image and thumbnail links", () => {
    expect(pickHostedUrls(ok, IMGBB_URL)).toEqual({ url: "https://i.ibb.co/abc/photo.jpg", thumb: "https://i.ibb.co/abc/thumb.jpg" });
  });
  it("falls back to display_url and reuses the image as its own thumbnail", () => {
    expect(pickHostedUrls({ data: { display_url: "https://i.ibb.co/x/y.png" } }, IMGBB_URL)).toEqual({ url: "https://i.ibb.co/x/y.png", thumb: "https://i.ibb.co/x/y.png" });
  });
  it("throws away links that are not ImgBB", () => {
    expect(pickHostedUrls({ data: { url: "https://evil.com/a.jpg" } }, IMGBB_URL)).toBeNull();
    expect(pickHostedUrls({ data: { url: "http://i.ibb.co/a.jpg" } }, IMGBB_URL)).toBeNull();
    expect(pickHostedUrls({ data: { url: "https://i.ibb.co/a.jpg", thumb: { url: "https://evil.com/t.jpg" } } }, IMGBB_URL)?.thumb).toBe("https://i.ibb.co/a.jpg");
  });
  it("copes with nonsense", () => {
    expect(pickHostedUrls(null, IMGBB_URL)).toBeNull();
    expect(pickHostedUrls({}, IMGBB_URL)).toBeNull();
    expect(pickHostedUrls("x", IMGBB_URL)).toBeNull();
    expect(pickHostedUrls({ data: { url: `https://i.ibb.co/${"a".repeat(400)}` } }, IMGBB_URL)).toBeNull();
  });
});
