/**
 * Browser-side image helpers. Phone photos are often 5–12 MB; shrinking them before upload is what makes uploads
 * work on slow mobile data and stay under the server's size limit.
 */
import { MAX_UPLOAD_BYTES } from "./constants";

export type UploadResult = { url: string; thumb?: string; w?: number; h?: number };

const ACCEPTED = /^image\/(jpeg|png|webp|gif|avif)$/;

export const ACCEPT_ATTR = "image/jpeg,image/png,image/webp";

export function checkImageFile(file: File): string | null {
  if (!ACCEPTED.test(file.type)) return "শুধু JPG, PNG বা WebP ছবি দেওয়া যাবে।";
  if (file.size > 40 * 1024 * 1024) return "ছবিটি অনেক বড় (৪০ MB-এর বেশি)।";
  return null;
}

export type CompressOptions = { maxSide?: number; quality?: number; square?: boolean };

/**
 * Scales the image down (and optionally crops it to a centred square) and re-encodes it as JPEG.
 * Small photos that need no change are returned as they are. Throws a Bengali message if the file cannot be read.
 */
export async function compressImage(file: File, { maxSide = 1600, quality = 0.85, square = false }: CompressOptions = {}): Promise<File> {
  const problem = checkImageFile(file);
  if (problem) throw new Error(problem);

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("ছবিটি পড়া যায়নি। অন্য একটি ছবি বেছে নিন।");
  }

  const { width, height } = bitmap;
  const side = Math.min(width, height);
  const needsWork = square ? width !== height || side > maxSide : Math.max(width, height) > maxSide || file.size > 1.5 * 1024 * 1024;
  if (!needsWork) {
    bitmap.close();
    return file;
  }

  const crop = square ? { sx: (width - side) / 2, sy: (height - side) / 2, sw: side, sh: side } : { sx: 0, sy: 0, sw: width, sh: height };
  const scale = Math.min(1, maxSide / Math.max(crop.sw, crop.sh));
  const w = Math.max(1, Math.round(crop.sw * scale));
  const h = Math.max(1, Math.round(crop.sh * scale));

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    bitmap.close();
    return file;
  }
  ctx.fillStyle = "#fff"; // JPEG has no transparency
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(bitmap, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, w, h);
  bitmap.close();

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
  if (!blob) return file;
  const name = file.name.replace(/\.[^.]+$/, "") || "photo";
  return new File([blob], `${name}.jpg`, { type: "image/jpeg" });
}

/** Sends one image to /api/upload with progress. Rejects with a Bengali message. */
export function uploadImage(file: File, token: string, onProgress?: (percent: number) => void): Promise<UploadResult> {
  return new Promise((resolve, reject) => {
    if (file.size > MAX_UPLOAD_BYTES) return reject(new Error("ছবিটি অনেক বড়। ছোট একটি ছবি দিন।"));
    const body = new FormData();
    body.append("file", file);
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/upload");
    xhr.setRequestHeader("authorization", `Bearer ${token}`);
    xhr.timeout = 60_000;
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress?.(Math.round((e.loaded / e.total) * 100));
    xhr.onerror = () => reject(new Error("ইন্টারনেট সংযোগ নেই। সংযোগ দেখে আবার চেষ্টা করুন।"));
    xhr.ontimeout = () => reject(new Error("আপলোডে অনেক সময় লাগছে। আবার চেষ্টা করুন।"));
    xhr.onload = () => {
      let json: { url?: string; thumb?: string; w?: number; h?: number; error?: string } = {};
      try {
        json = JSON.parse(xhr.responseText);
      } catch {
        /* not JSON */
      }
      if (xhr.status >= 200 && xhr.status < 300 && json.url) resolve({ url: json.url, thumb: json.thumb, w: json.w, h: json.h });
      else reject(new Error(json.error || "ছবি আপলোড করা যায়নি। আবার চেষ্টা করুন।"));
    };
    xhr.send(body);
  });
}
