import { Loader2, type LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ComponentProps } from "react";

export type ButtonVariant = "primary" | "soft" | "outline" | "ghost" | "danger" | "success";
export type ButtonSize = "sm" | "md" | "lg";

type Own = {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Shows a spinner and blocks clicks while an action runs. */
  loading?: boolean;
  icon?: LucideIcon;
  iconRight?: LucideIcon;
  /** Stretches to the full width of its container. */
  full?: boolean;
};

/** The class list of a button, for places that need a styled <a> or <label> instead of a <button>. */
export function buttonClass({ variant = "primary", size = "md", full = false, iconOnly = false }: Own & { iconOnly?: boolean } = {}, extra = ""): string {
  return ["btn", `btn-${variant}`, size !== "md" && `btn-${size}`, iconOnly && "btn-icon", full && "w-full", extra].filter(Boolean).join(" ");
}

type ButtonProps = Own & Omit<ComponentProps<"button">, keyof Own> & { href?: undefined };
type LinkProps = Own & Omit<ComponentProps<typeof Link>, keyof Own | "href"> & { href: string };

/**
 * One button for the whole site. Pass `href` and it becomes a link with the same look.
 * Buttons never submit a form unless you ask: `type` defaults to "button".
 */
export function Button(props: ButtonProps | LinkProps) {
  const { variant, size, loading, icon: Icon, iconRight: IconRight, full, className, children, ...rest } = props;
  const cls = buttonClass({ variant, size, full }, className);
  const inner = (
    <>
      {loading ? <Loader2 className="size-[1.1em] animate-spin" aria-hidden /> : Icon ? <Icon className="size-[1.15em] shrink-0" aria-hidden /> : null}
      {children}
      {IconRight && !loading ? <IconRight className="size-[1.15em] shrink-0" aria-hidden /> : null}
    </>
  );

  if (typeof (rest as LinkProps).href === "string") {
    return (
      <Link {...(rest as Omit<LinkProps, keyof Own>)} className={cls}>
        {inner}
      </Link>
    );
  }
  const { type = "button", disabled, ...button } = rest as Omit<ButtonProps, keyof Own>;
  return (
    <button {...button} type={type} className={cls} disabled={disabled || loading} aria-busy={loading || undefined}>
      {inner}
    </button>
  );
}

/** A square icon-only button. `label` is required: it is the accessible name and the tooltip. */
export function IconButton({
  label,
  icon: Icon,
  variant = "ghost",
  size = "md",
  className,
  ...rest
}: Omit<ComponentProps<"button">, "children"> & { label: string; icon: LucideIcon; variant?: ButtonVariant; size?: ButtonSize }) {
  return (
    <button type="button" aria-label={label} title={label} className={buttonClass({ variant, size, iconOnly: true }, className)} {...rest}>
      <Icon className="size-[1.25em]" aria-hidden />
    </button>
  );
}
