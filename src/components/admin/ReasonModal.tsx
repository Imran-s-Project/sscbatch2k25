"use client";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Field, Textarea } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";

/** Asks for a short reason before something is refused, suspended or sent back, so the person affected is told why. */
export default function ReasonModal({
  open,
  title,
  description,
  confirmLabel,
  required = false,
  busy = false,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  description?: string;
  confirmLabel: string;
  required?: boolean;
  busy?: boolean;
  onConfirm: (reason: string) => void;
  onClose: () => void;
}) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const close = () => {
    setReason("");
    setError("");
    onClose();
  };
  return (
    <Modal
      open={open}
      onClose={close}
      title={title}
      footer={
        <>
          <Button variant="ghost" onClick={close}>
            বাতিল
          </Button>
          <Button
            variant="danger"
            loading={busy}
            onClick={() => {
              const text = reason.trim();
              if (required && !text) return setError("একটি কারণ লিখুন।");
              onConfirm(text);
              setReason("");
              setError("");
            }}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <Field label="কারণ" hint={description ?? "এটি সদস্যকে ড্যাশবোর্ডে দেখানো হবে।"} error={error}>
        <Textarea rows={3} maxLength={200} value={reason} onChange={(e) => setReason(e.target.value)} autoFocus invalid={!!error} />
      </Field>
    </Modal>
  );
}
