"use client";
import { useCallback, useState } from "react";
import { authClient } from "./firebase";
import { compressImage, uploadImage, type CompressOptions, type UploadResult } from "./image";

/**
 * Picks a photo → shrinks it in the browser → sends it to /api/upload → gives back the hosted URLs.
 *
 *   const { upload, busy, progress } = useUpload();
 *   const { url, thumb, w, h } = await upload(file, { square: true, maxSide: 800 });
 *
 * `progress` is 0 while the photo is being prepared, then 0–100 while it uploads, and null when idle.
 * `upload` rejects with a Bengali message that is safe to show in a toast.
 */
export function useUpload() {
  const [progress, setProgress] = useState<number | null>(null);

  const upload = useCallback(async (file: File, options?: CompressOptions): Promise<UploadResult> => {
    setProgress(0);
    try {
      const user = authClient().currentUser;
      if (!user) throw new Error("আগে লগইন করুন।");
      const prepared = await compressImage(file, options);
      const token = await user.getIdToken();
      return await uploadImage(prepared, token, setProgress);
    } finally {
      setProgress(null);
    }
  }, []);

  return { upload, progress, busy: progress !== null };
}
