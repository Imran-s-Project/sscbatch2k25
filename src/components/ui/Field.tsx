"use client";
import { ChevronDown, Eye, EyeOff } from "lucide-react";
import { useState, type ComponentProps, type ReactNode } from "react";

/**
 * A labelled form control with a hint and an error message.
 * By default the <label> wraps the control, so clicking the text focuses it. Use as="div" for groups of radios.
 */
export function Field({
  label,
  hint,
  error,
  required,
  as = "label",
  className = "",
  children,
}: {
  label: ReactNode;
  hint?: ReactNode;
  error?: string;
  required?: boolean;
  as?: "label" | "div";
  className?: string;
  children: ReactNode;
}) {
  const body = (
    <>
      <span className="field-label">
        {label}
        {required && <span className="text-bad" aria-hidden="true"> *</span>}
      </span>
      {children}
      {error ? (
        <span className="field-error" role="alert">
          {error}
        </span>
      ) : hint ? (
        <span className="field-hint">{hint}</span>
      ) : null}
    </>
  );
  return as === "div" ? (
    <div role="group" className={`field ${className}`}>
      {body}
    </div>
  ) : (
    <label className={`field ${className}`}>{body}</label>
  );
}

type Invalid = { invalid?: boolean };

export function Input({ className = "", invalid, ...rest }: ComponentProps<"input"> & Invalid) {
  return <input className={`input ${className}`} aria-invalid={invalid || undefined} {...rest} />;
}

export function Textarea({ className = "", invalid, ...rest }: ComponentProps<"textarea"> & Invalid) {
  return <textarea className={`input ${className}`} aria-invalid={invalid || undefined} {...rest} />;
}

export function Select({ className = "", invalid, children, ...rest }: ComponentProps<"select"> & Invalid) {
  return (
    <span className="relative block">
      <select className={`input ${className}`} aria-invalid={invalid || undefined} {...rest}>
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
    </span>
  );
}

/** A password box with a show/hide toggle (people mistype passwords on phones). */
export function PasswordInput({ className = "", invalid, ...rest }: Omit<ComponentProps<"input">, "type"> & Invalid) {
  const [shown, setShown] = useState(false);
  return (
    <span className="relative block">
      <input className={`input pr-12 ${className}`} type={shown ? "text" : "password"} aria-invalid={invalid || undefined} {...rest} />
      <button
        type="button"
        onClick={() => setShown((s) => !s)}
        aria-label={shown ? "পাসওয়ার্ড লুকান" : "পাসওয়ার্ড দেখান"}
        aria-pressed={shown}
        className="absolute right-1.5 top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded-lg text-muted hover:bg-surface-2 hover:text-ink"
      >
        {shown ? <EyeOff className="size-[1.15rem]" aria-hidden /> : <Eye className="size-[1.15rem]" aria-hidden />}
      </button>
    </span>
  );
}
