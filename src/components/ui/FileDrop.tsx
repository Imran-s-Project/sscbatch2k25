"use client";
import { useId, useState, type DragEvent, type ReactNode } from "react";
import { ACCEPT_ATTR } from "@/lib/image";

/**
 * A drop zone that is also a normal file button (works with the keyboard and on phones).
 * It only hands the chosen file(s) to `onFiles`; what happens next (compress, upload, preview) is up to the screen.
 * Put whatever should be shown inside it (an icon, a preview, "Choose a photo").
 */
export function FileDrop({
  onFiles,
  children,
  multiple = false,
  accept = ACCEPT_ATTR,
  disabled = false,
  className = "",
}: {
  onFiles: (files: File[]) => void;
  children: ReactNode;
  multiple?: boolean;
  accept?: string;
  disabled?: boolean;
  className?: string;
}) {
  const id = useId();
  const [over, setOver] = useState(false);

  const take = (list: FileList | null) => {
    const files = [...(list ?? [])];
    if (files.length) onFiles(multiple ? files : files.slice(0, 1));
  };
  const onDrop = (e: DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setOver(false);
    if (!disabled) take(e.dataTransfer.files);
  };

  return (
    <label
      htmlFor={id}
      onDragOver={(e) => {
        e.preventDefault();
        if (!disabled) setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={onDrop}
      aria-disabled={disabled || undefined}
      className={`relative grid cursor-pointer place-items-center rounded-card border-2 border-dashed text-center transition-colors focus-within:border-brand focus-within:bg-brand-soft ${
        over ? "border-brand bg-brand-soft" : "border-line-strong bg-surface hover:border-brand"
      } ${disabled ? "pointer-events-none opacity-60" : ""} ${className}`}
    >
      <input
        id={id}
        type="file"
        accept={accept}
        multiple={multiple}
        disabled={disabled}
        className="sr-only"
        onChange={(e) => {
          take(e.target.files);
          e.target.value = ""; // choosing the same file again must still fire onChange
        }}
      />
      {children}
    </label>
  );
}
