// COPY of website/components/ui/Button.tsx (owner: website) — change it there first.
// Pill buttons. Colour rule: "action" (signal red) is ONLY for primary CTAs and switching things off;
// "ghost" for everything else; "toggle" for on/off controls (aria-pressed). Never cyan on a button.
import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from "react";

export type ButtonVariant = "action" | "ghost" | "toggle";
export type ButtonSize = "sm" | "md" | "lg";

const BASE =
  "inline-flex select-none items-center justify-center gap-2 rounded-full font-mono font-bold uppercase tracking-[0.1em] " +
  "transition-[background-color,border-color,color,transform] duration-150 ease-relay active:scale-[0.98] " +
  "disabled:cursor-not-allowed disabled:opacity-50 aria-disabled:opacity-60 whitespace-nowrap";

const VARIANTS: Record<ButtonVariant, string> = {
  // White text on #d61a22 is ~5.1:1; hover darkens (a lighter red would fail AA with white).
  action:
    "bg-signal text-white hover:bg-signal-press focus-visible:outline-white focus-visible:shadow-[0_0_0_6px_var(--color-signal-ring)]",
  ghost: "border border-white/20 text-ink hover:border-white/50 hover:bg-white/5",
  toggle:
    "border border-white/20 text-ink-2 hover:border-white/50 hover:text-ink aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-night-0",
};

const SIZES: Record<ButtonSize, string> = {
  sm: "min-h-10 px-4 text-[0.75rem]",
  md: "min-h-12 px-5 text-[0.8125rem]",
  lg: "min-h-14 px-7 text-[0.875rem]",
};

export const buttonClass = (variant: ButtonVariant = "ghost", size: ButtonSize = "md", extra = ""): string =>
  `${BASE} ${VARIANTS[variant]} ${SIZES[size]} ${extra}`;

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  readonly variant?: ButtonVariant;
  readonly size?: ButtonSize;
  readonly children: ReactNode;
}

/** A <button>. For a toggle, pass aria-pressed. Prefer aria-disabled over disabled so it stays focusable. */
export function Button({ variant = "ghost", size = "md", className = "", type = "button", children, ...rest }: ButtonProps) {
  return (
    <button type={type} className={buttonClass(variant, size, className)} {...rest}>
      {children}
    </button>
  );
}

export interface ButtonLinkProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
  readonly href: string;
  readonly variant?: Exclude<ButtonVariant, "toggle">;
  readonly size?: ButtonSize;
  readonly children: ReactNode;
}

/** An in-page link that looks like a button (e.g. "#tableau-de-bord"). */
export function ButtonLink({ variant = "ghost", size = "md", className = "", children, ...rest }: ButtonLinkProps) {
  return (
    <a className={buttonClass(variant, size, className)} {...rest}>
      {children}
    </a>
  );
}
