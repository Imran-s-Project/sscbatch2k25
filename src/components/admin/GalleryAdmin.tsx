"use client";
import { Check, CheckCheck, ImagePlus, Images, Pencil, RotateCcw, Trash2, X } from "lucide-react";
import { addDoc, collection, deleteDoc, doc, serverTimestamp, updateDoc, writeBatch } from "firebase/firestore";
import { useEffect, useMemo, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { useConfirm } from "@/components/ui/Confirm";
import { EmptyState, ErrorState } from "@/components/ui/EmptyState";
import { FileDrop } from "@/components/ui/FileDrop";
import { Modal } from "@/components/ui/Modal";
import { SkeletonList } from "@/components/ui/Skeleton";
import { Tabs } from "@/components/ui/Tabs";
import { useToast } from "@/components/ui/Toast";
import Lightbox from "@/components/gallery/Lightbox";
import { PhotoFields, blankPhoto } from "@/components/gallery/PhotoFields";
import { myUid } from "@/lib/admin";
import { PHOTO_STATUS } from "@/lib/constants";
import { useAuth } from "@/lib/auth-context";
import { chunk, listDocs, logAudit, refreshPublic } from "@/lib/db";
import { explain } from "@/lib/errors";
import { dbClient } from "@/lib/firebase";
import { dhaka, num } from "@/lib/format";
import { checkImageFile } from "@/lib/image";
import type { Photo } from "@/lib/types";
import { useAsync } from "@/lib/use-async";
import { useUpload } from "@/lib/use-upload";
import { validatePhoto, type Errors, type PhotoInput } from "@/lib/validators";
import RequirePerm from "./RequirePerm";

type Tab = "pending" | "approved" | "rejected";

function GalleryManager() {
  const auth = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const uploader = useUpload();
  const [tab, setTab] = useState<Tab>("pending");
  const [viewing, setViewing] = useState<number | null>(null);
  const [editing, setEditing] = useState<Photo | null>(null);
  const [fields, setFields] = useState(blankPhoto);
  const [errors, setErrors] = useState<Errors<keyof PhotoInput>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");

  const data = useAsync(() => listDocs<Photo>("galleryPhotos", { orderBy: ["createdAt", "desc"], limit: 300 }), "admin-photos");
  const all = useMemo(() => data.data ?? [], [data.data]);
  const counts = useMemo(() => ({ pending: all.filter((p) => p.status === "pending").length, approved: all.filter((p) => p.status === "approved").length, rejected: all.filter((p) => p.status === "rejected").length }), [all]);
  const list = useMemo(() => all.filter((p) => p.status === tab), [all, tab]);

  useEffect(() => {
    if (!file) return setPreview("");
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const setStatus = async (p: Photo, status: Tab) => {
    if (busy) return;
    setBusy(p.id);
    try {
      await updateDoc(doc(dbClient(), "galleryPhotos", p.id), { status, reviewedBy: myUid(), reviewedAt: serverTimestamp() });
      data.setData((x) => x?.map((y) => (y.id === p.id ? { ...y, status } : y)));
      toast.success(status === "approved" ? "ছবি প্রকাশিত হয়েছে" : status === "rejected" ? "ছবি প্রত্যাখ্যান করা হয়েছে" : "ছবি পর্যালোচনায় ফেরানো হয়েছে");
      await logAudit(status === "approved" ? "photo-approve" : "photo-reject", p.caption || p.ownerName || p.id);
      void refreshPublic("/gallery", "/");
    } catch (e) {
      toast.error(explain(e).message);
    } finally {
      setBusy(null);
    }
  };

  const approveAll = async () => {
    const targets = list.filter((p) => p.status === "pending");
    if (!targets.length) return;
    if (!(await confirm({ title: `${num(targets.length)}টি ছবিই প্রকাশ করবেন?`, description: "প্রতিটি ছবি দেখে নিয়েছেন তো? প্রকাশের পর সেগুলো গ্যালারিতে সবার সামনে আসবে।", confirmLabel: "সবগুলো প্রকাশ করুন" }))) return;
    setBusy("bulk");
    try {
      const db = dbClient();
      // Each update makes the security rules look up the staff role; Firestore allows 20 lookups per batch, so eight at a time.
      for (const part of chunk(targets, 8)) {
        const batch = writeBatch(db);
        for (const p of part) batch.update(doc(db, "galleryPhotos", p.id), { status: "approved", reviewedBy: myUid(), reviewedAt: serverTimestamp() });
        await batch.commit();
      }
      const ids = new Set(targets.map((p) => p.id));
      data.setData((x) => x?.map((y) => (ids.has(y.id) ? { ...y, status: "approved" } : y)));
      toast.success(`${num(targets.length)}টি ছবি প্রকাশিত হয়েছে`);
      await logAudit("photo-approve", `${targets.length}টি ছবি একসাথে`);
      void refreshPublic("/gallery", "/");
    } catch (e) {
      toast.error(explain(e).message);
      data.reload();
    } finally {
      setBusy(null);
    }
  };

  const openEdit = (p: Photo) => {
    setEditing(p);
    setFields({ caption: p.caption ?? "", credit: p.credit ?? "", category: p.category });
    setErrors({});
  };

  const saveEdit = async () => {
    if (!editing) return;
    const checked = validatePhoto(fields);
    setErrors(checked.errors);
    if (!checked.ok) return;
    setBusy(editing.id);
    try {
      // The rules require "reviewedBy/reviewedAt" on a staff update to be this admin and this moment, so an edit stamps them too.
      await updateDoc(doc(dbClient(), "galleryPhotos", editing.id), { ...checked.value, reviewedBy: myUid(), reviewedAt: serverTimestamp() });
      data.setData((x) => x?.map((y) => (y.id === editing.id ? { ...y, ...checked.value } : y)));
      toast.success("ছবির তথ্য সংরক্ষণ হয়েছে");
      await logAudit("photo-edit", checked.value.caption || editing.id);
      void refreshPublic("/gallery");
      setEditing(null);
    } catch (e) {
      toast.error(explain(e).message);
    } finally {
      setBusy(null);
    }
  };

  const remove = async (p: Photo) => {
    if (!(await confirm({ title: "ছবিটি মুছবেন?", description: "এটি আর ফেরানো যাবে না। ছবির মালিকের তালিকা থেকেও মুছে যাবে।", confirmLabel: "ছবিটি মুছুন", tone: "danger" }))) return;
    try {
      await deleteDoc(doc(dbClient(), "galleryPhotos", p.id));
      data.setData((x) => x?.filter((y) => y.id !== p.id));
      toast.success("ছবি মুছে ফেলা হয়েছে");
      await logAudit("photo-delete", p.caption || p.ownerName || p.id);
      void refreshPublic("/gallery", "/");
    } catch (e) {
      toast.error(explain(e).message);
    }
  };

  const upload = async () => {
    if (!file || busy) return;
    const checked = validatePhoto(fields);
    setErrors(checked.errors);
    if (!checked.ok) return;
    setBusy("upload");
    try {
      const up = await uploader.upload(file, { maxSide: 1600 });
      const ref = await addDoc(collection(dbClient(), "galleryPhotos"), {
        url: up.url,
        thumb: up.thumb ?? up.url,
        w: up.w ?? 1200,
        h: up.h ?? 800,
        ...checked.value,
        ownerId: myUid(),
        ownerName: (auth.profile?.name || auth.user?.displayName || "অ্যাডমিন").slice(0, 80),
        status: "approved",
        createdAt: serverTimestamp(),
      });
      data.setData((x) => [{ id: ref.id, url: up.url, thumb: up.thumb ?? up.url, w: up.w, h: up.h, ...checked.value, ownerId: myUid(), status: "approved", createdAt: new Date().toISOString() } as Photo, ...(x ?? [])]);
      toast.success("ছবি প্রকাশিত হয়েছে");
      await logAudit("photo-upload", checked.value.caption || ref.id);
      void refreshPublic("/gallery", "/");
      setAdding(false);
      setFile(null);
      setFields(blankPhoto);
      setTab("approved");
    } catch (e) {
      toast.error(explain(e).message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="h1">গ্যালারি</h1>
          <p className="lead mt-1">সদস্যদের পাঠানো ছবি দেখে প্রকাশ করুন।</p>
        </div>
        <Button icon={ImagePlus} onClick={() => setAdding(true)}>
          ছবি যোগ করুন
        </Button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs
          label="ছবির অবস্থা"
          value={tab}
          onChange={setTab}
          items={[
            { value: "pending", label: "পর্যালোচনায়", count: counts.pending },
            { value: "approved", label: "প্রকাশিত", count: counts.approved },
            { value: "rejected", label: "প্রত্যাখ্যাত", count: counts.rejected },
          ]}
        />
        {tab === "pending" && list.length > 1 && (
          <Button variant="outline" icon={CheckCheck} loading={busy === "bulk"} disabled={!!busy && busy !== "bulk"} onClick={approveAll}>
            সবগুলো প্রকাশ করুন
          </Button>
        )}
      </div>

      {data.loading ? (
        <SkeletonList rows={3} rowClassName="h-40" />
      ) : data.error != null ? (
        <ErrorState hint error={data.error} onRetry={data.reload} />
      ) : list.length === 0 ? (
        <EmptyState icon={Images} title={tab === "pending" ? "পর্যালোচনার অপেক্ষায় কোনো ছবি নেই" : "এই তালিকা ফাঁকা"}>
          {tab === "pending" ? "সদস্যরা ছবি পাঠালে এখানে দেখা যাবে।" : "এই অবস্থায় এখন কোনো ছবি নেই।"}
        </EmptyState>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((p, i) => {
            const b = busy === p.id;
            return (
              <li key={p.id} className="card overflow-hidden">
                <button type="button" onClick={() => setViewing(i)} aria-label="ছবিটি বড় করে দেখুন" className="block w-full bg-surface-2">
                  <img src={p.thumb ?? p.url} alt={p.caption || "সদস্যের পাঠানো ছবি"} loading="lazy" className="aspect-[4/3] w-full object-cover" />
                </button>
                <div className="grid gap-2.5 p-3.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={PHOTO_STATUS[p.status ?? "pending"].tone}>{PHOTO_STATUS[p.status ?? "pending"].label}</Badge>
                    <span className="text-xs text-faint">{p.category}</span>
                  </div>
                  {p.caption && <p className="line-clamp-2 text-sm">{p.caption}</p>}
                  <p className="text-xs text-faint">
                    <span className="font-semibold text-muted">{p.ownerName || "অজানা"}</span> {dhaka(p.createdAt, true)}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {p.status !== "approved" && (
                      <Button size="sm" icon={Check} loading={b} disabled={!!busy && !b} onClick={() => setStatus(p, "approved")}>
                        প্রকাশ
                      </Button>
                    )}
                    {p.status === "pending" && (
                      <Button size="sm" variant="outline" icon={X} disabled={!!busy} onClick={() => setStatus(p, "rejected")}>
                        প্রত্যাখ্যান
                      </Button>
                    )}
                    {p.status === "approved" && (
                      <Button size="sm" variant="outline" icon={RotateCcw} disabled={!!busy} onClick={() => setStatus(p, "pending")}>
                        প্রকাশ বন্ধ
                      </Button>
                    )}
                    <Button size="sm" variant="ghost" icon={Pencil} disabled={!!busy} onClick={() => openEdit(p)}>
                      সম্পাদনা
                    </Button>
                    <Button size="sm" variant="ghost" icon={Trash2} disabled={!!busy} onClick={() => remove(p)}>
                      মুছুন
                    </Button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {viewing !== null && <Lightbox photos={list} index={Math.min(viewing, list.length - 1)} onIndex={setViewing} onClose={() => setViewing(null)} />}

      <Modal
        open={!!editing}
        onClose={() => setEditing(null)}
        title="ছবির তথ্য বদলান"
        footer={
          <>
            <Button variant="ghost" onClick={() => setEditing(null)}>
              বাতিল
            </Button>
            <Button loading={!!editing && busy === editing.id} onClick={saveEdit}>
              সংরক্ষণ করুন
            </Button>
          </>
        }
      >
        <PhotoFields value={fields} errors={errors} onChange={setFields} />
      </Modal>

      <Modal
        open={adding}
        onClose={() => {
          if (!busy) {
            setAdding(false);
            setFile(null);
          }
        }}
        title="ছবি যোগ করুন"
        footer={
          <>
            <Button variant="ghost" disabled={busy === "upload"} onClick={() => { setAdding(false); setFile(null); }}>
              বাতিল
            </Button>
            <Button loading={busy === "upload"} disabled={!file} onClick={upload}>
              {busy === "upload" && uploader.progress ? `আপলোড হচ্ছে ${num(uploader.progress)}%` : "প্রকাশ করুন"}
            </Button>
          </>
        }
      >
        <div className="grid gap-4">
          {!file ? (
            <FileDrop
              onFiles={([f]) => {
                const problem = checkImageFile(f);
                if (problem) toast.error(problem);
                else setFile(f);
              }}
              className="px-6 py-10"
            >
              <span className="grid justify-items-center gap-2">
                <ImagePlus className="size-7 text-brand" aria-hidden />
                <span className="font-bold">ছবি বেছে নিন</span>
                <span className="text-sm text-muted">অ্যাডমিনের যোগ করা ছবি সরাসরি প্রকাশিত হয়।</span>
              </span>
            </FileDrop>
          ) : (
            <div className="relative overflow-hidden rounded-2xl bg-surface-2">
              {preview && <img src={preview} alt="নির্বাচিত ছবির প্রিভিউ" className="max-h-60 w-full object-contain" />}
              <button type="button" onClick={() => setFile(null)} aria-label="ছবিটি বাদ দিন" className="absolute right-2 top-2 grid size-9 place-items-center rounded-full bg-ink/70 text-bg hover:bg-ink">
                <X className="size-4" aria-hidden />
              </button>
            </div>
          )}
          <PhotoFields value={fields} errors={errors} onChange={setFields} />
        </div>
      </Modal>
    </div>
  );
}

export default function GalleryAdmin() {
  return (
    <RequirePerm perm="gallery">
      <GalleryManager />
    </RequirePerm>
  );
}
