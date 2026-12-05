"use client";
import { ImagePlus, Images, Pencil, Send, Trash2, X } from "lucide-react";
import { addDoc, collection, deleteDoc, doc, serverTimestamp, updateDoc } from "firebase/firestore";
import { useEffect, useState, type FormEvent } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Callout } from "@/components/ui/Callout";
import { useConfirm } from "@/components/ui/Confirm";
import { EmptyState, ErrorState } from "@/components/ui/EmptyState";
import { FileDrop } from "@/components/ui/FileDrop";
import { Modal } from "@/components/ui/Modal";
import { SkeletonList } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";
import { PHOTO_STATUS } from "@/lib/constants";
import { useAuth } from "@/lib/auth-context";
import { listDocs, refreshPublic } from "@/lib/db";
import { explain } from "@/lib/errors";
import { dbClient } from "@/lib/firebase";
import { dhaka, toBn } from "@/lib/format";
import { checkImageFile } from "@/lib/image";
import type { Photo } from "@/lib/types";
import { useAsync } from "@/lib/use-async";
import { useUpload } from "@/lib/use-upload";
import { PhotoFields, blankPhoto as blank } from "@/components/gallery/PhotoFields";
import { validatePhoto, type Errors, type PhotoInput } from "@/lib/validators";

const MAX_WAITING = 10;
/** Send photos to the gallery, see where each one stands, fix a caption while it waits, or take a photo back. */
export default function MyPhotos() {
  const auth = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const uploader = useUpload();
  const uid = auth.user?.uid ?? "";

  const list = useAsync(() => listDocs<Photo>("galleryPhotos", { where: [["ownerId", "==", uid]], orderBy: ["createdAt", "desc"], limit: 100 }), `my-photos:${uid}`, !!uid);
  const photos = list.data ?? [];
  const waiting = photos.filter((p) => p.status === "pending").length;

  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [fields, setFields] = useState(blank);
  const [errors, setErrors] = useState<Errors<keyof PhotoInput>>({});
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<Photo | null>(null);
  const [editFields, setEditFields] = useState(blank);
  const [editErrors, setEditErrors] = useState<Errors<keyof PhotoInput>>({});

  useEffect(() => {
    if (!file) return setPreview("");
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const choose = (f: File) => {
    const problem = checkImageFile(f);
    if (problem) return toast.error(problem);
    setFile(f);
  };

  const send = async (e: FormEvent) => {
    e.preventDefault();
    if (!file || busy) return;
    const checked = validatePhoto(fields);
    setErrors(checked.errors);
    if (!checked.ok) return;
    setBusy(true);
    try {
      const up = await uploader.upload(file, { maxSide: 1600 });
      const ref = await addDoc(collection(dbClient(), "galleryPhotos"), {
        url: up.url,
        thumb: up.thumb ?? up.url,
        w: up.w ?? 1200,
        h: up.h ?? 800,
        ...checked.value,
        ownerId: uid,
        ownerName: (auth.profile?.name ?? auth.user?.displayName ?? "").slice(0, 80),
        status: "pending",
        createdAt: serverTimestamp(),
      });
      list.setData((all) => [{ id: ref.id, url: up.url, thumb: up.thumb ?? up.url, w: up.w, h: up.h, ...checked.value, ownerId: uid, status: "pending", createdAt: new Date().toISOString() } as Photo, ...(all ?? [])]);
      setFile(null);
      setFields(blank);
      toast.success("ছবি পাঠানো হয়েছে। অ্যাডমিন দেখে প্রকাশ করবেন");
    } catch (err) {
      toast.error(explain(err).message);
    } finally {
      setBusy(false);
    }
  };

  const openEdit = (p: Photo) => {
    setEditing(p);
    setEditFields({ caption: p.caption ?? "", credit: p.credit ?? "", category: p.category });
    setEditErrors({});
  };

  const saveEdit = async () => {
    if (!editing) return;
    const checked = validatePhoto(editFields);
    setEditErrors(checked.errors);
    if (!checked.ok) return;
    setBusy(true);
    try {
      await updateDoc(doc(dbClient(), "galleryPhotos", editing.id), checked.value);
      list.setData((all) => all?.map((p) => (p.id === editing.id ? { ...p, ...checked.value } : p)));
      setEditing(null);
      toast.success("ছবির তথ্য সংরক্ষণ হয়েছে");
    } catch (err) {
      toast.error(explain(err).message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async (p: Photo) => {
    const ok = await confirm({ title: "ছবিটি মুছবেন?", description: p.status === "approved" ? "গ্যালারি থেকেও ছবিটি সরে যাবে। এটি আর ফেরানো যাবে না।" : "এটি আর ফেরানো যাবে না।", confirmLabel: "ছবিটি মুছুন", tone: "danger" });
    if (!ok) return;
    try {
      await deleteDoc(doc(dbClient(), "galleryPhotos", p.id));
      list.setData((all) => all?.filter((x) => x.id !== p.id));
      toast.success("ছবি মুছে ফেলা হয়েছে");
      if (p.status === "approved") void refreshPublic("/gallery", "/");
    } catch (err) {
      toast.error(explain(err).message);
    }
  };

  return (
    <div className="grid gap-6">
      <div>
        <h1 className="h2">আমার ছবি</h1>
        <p className="mt-1 text-muted">স্কুলজীবন, বন্ধুদের আড্ডা বা ব্যাচের অনুষ্ঠানের ছবি পাঠান। অ্যাডমিন দেখে প্রকাশ করলে গ্যালারিতে সবার সামনে আসবে।</p>
      </div>

      {!auth.isMember ? (
        <Callout tone="warn" title="অ্যাকাউন্ট যাচাই হলে ছবি পাঠাতে পারবেন">
          অ্যাডমিনের অনুমোদনের পর এখানে ছবি পাঠানোর ফর্ম চালু হবে।
        </Callout>
      ) : (
        <form onSubmit={send} noValidate className="card card-pad grid gap-5">
          {!file ? (
            <FileDrop onFiles={([f]) => choose(f)} disabled={waiting >= MAX_WAITING} className="px-6 py-10">
              <span className="grid justify-items-center gap-2">
                <span className="grid size-12 place-items-center rounded-2xl bg-brand-soft text-brand">
                  <ImagePlus className="size-6" aria-hidden />
                </span>
                <span className="font-bold">ছবি বেছে নিন বা এখানে ছেড়ে দিন</span>
                <span className="text-sm text-muted">JPG, PNG বা WebP। বড় ছবি আপনা থেকে ছোট হয়ে যাবে।</span>
              </span>
            </FileDrop>
          ) : (
            <div className="grid gap-5 sm:grid-cols-[12rem_1fr]">
              <div className="relative self-start overflow-hidden rounded-2xl bg-surface-2">
                {preview && <img src={preview} alt="নির্বাচিত ছবির প্রিভিউ" className="aspect-[4/3] w-full object-cover" />}
                <button type="button" onClick={() => setFile(null)} disabled={busy} aria-label="ছবিটি বাদ দিন" className="absolute right-2 top-2 grid size-9 place-items-center rounded-full bg-ink/70 text-bg hover:bg-ink">
                  <X className="size-4" aria-hidden />
                </button>
              </div>
              <PhotoFields value={fields} errors={errors} onChange={setFields} />
            </div>
          )}
          {waiting >= MAX_WAITING && <p className="text-sm text-warn">একসাথে {toBn(MAX_WAITING)}টির বেশি ছবি পর্যালোচনায় রাখা যায় না। কয়েকটি প্রকাশিত হলে আবার পাঠান।</p>}
          {file && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-muted" aria-live="polite">
                {busy ? (uploader.progress ? `আপলোড হচ্ছে ${toBn(uploader.progress)}%` : "ছবি তৈরি হচ্ছে…") : "পাঠানোর আগে ক্যাপশন লিখে নিন।"}
              </p>
              <Button type="submit" size="lg" icon={Send} loading={busy} disabled={waiting >= MAX_WAITING}>
                ছবি পাঠান
              </Button>
            </div>
          )}
        </form>
      )}

      {list.loading ? (
        <SkeletonList rows={3} rowClassName="h-24" />
      ) : list.error != null ? (
        <ErrorState error={list.error} onRetry={list.reload} />
      ) : photos.length === 0 ? (
        <EmptyState icon={Images} title="এখনো কোনো ছবি পাঠাননি">
          প্রথম ছবিটি পাঠালে এখানে তার অবস্থা (পর্যালোচনায়, প্রকাশিত) দেখতে পাবেন।
        </EmptyState>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {photos.map((p) => {
            const s = PHOTO_STATUS[p.status ?? "pending"];
            return (
              <li key={p.id} className="card overflow-hidden">
                <img src={p.thumb ?? p.url} alt={p.caption || "আমার পাঠানো ছবি"} loading="lazy" className="aspect-[4/3] w-full bg-surface-2 object-cover" />
                <div className="grid gap-2 p-3.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={s.tone}>{s.label}</Badge>
                    <span className="text-xs text-faint">{p.category}</span>
                  </div>
                  {p.caption && <p className="line-clamp-2 text-sm">{p.caption}</p>}
                  <p className="text-xs text-faint">{dhaka(p.createdAt)}</p>
                  <div className="flex flex-wrap gap-2">
                    {p.status === "pending" && (
                      <Button size="sm" variant="outline" icon={Pencil} onClick={() => openEdit(p)}>
                        সম্পাদনা
                      </Button>
                    )}
                    <Button size="sm" variant="ghost" icon={Trash2} onClick={() => remove(p)}>
                      মুছুন
                    </Button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <Modal
        open={!!editing}
        onClose={() => setEditing(null)}
        title="ছবির তথ্য বদলান"
        footer={
          <>
            <Button variant="ghost" onClick={() => setEditing(null)}>
              বাতিল
            </Button>
            <Button loading={busy} onClick={saveEdit}>
              সংরক্ষণ করুন
            </Button>
          </>
        }
      >
        <PhotoFields value={editFields} errors={editErrors} onChange={setEditFields} />
      </Modal>
    </div>
  );
}
