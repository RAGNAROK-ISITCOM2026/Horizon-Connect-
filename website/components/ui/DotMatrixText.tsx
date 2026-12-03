// Dot-matrix type (Doto). Only for: the hero clock, the big story lines, dashboard figures, the energy formula,
// the finale title and the nav logotype. Never under 32px except the logo, never body text or buttons.
// Server-safe: the reveal is the `boot-sweep` CSS class or a <Reveal variant="sweep"> around it.
import type { ReactNode } from "react";

export type DotSize = "xl" | "l" | "figure" | "logo";

const SIZES: Record<DotSize, string> = {
  xl: "text-display-xl font-black",
  l: "text-display-l font-extrabold",
  figure: "text-figure font-extrabold tabular",
  logo: "text-[18px] leading-none font-bold tracking-[0.08em]",
};

export interface DotMatrixTextProps {
  readonly children: ReactNode;
  readonly size?: DotSize;
  readonly as?: "span" | "p" | "div" | "h1" | "h2" | "h3" | "strong";
  /** Square dots (ROND 0), the screen-pixel look for dashboard figures. Default: round LED dots (ROND 100). */
  readonly isSquare?: boolean;
  /** Cyan + glow: only for things that are ON or live (e.g. "7" PCs still on). */
  readonly isLive?: boolean;
  readonly className?: string;
}

export function DotMatrixText({ children, size = "l", as: Tag = "span", isSquare = false, isLive = false, className = "" }: DotMatrixTextProps) {
  const tone = isLive ? "text-oled glow-text" : "";
  return <Tag className={`font-dot ${isSquare ? "dot-square" : "dot-round"} ${SIZES[size]} ${tone} ${className}`}>{children}</Tag>;
}

/**
 * The "≈" of every estimate: Space Mono, ink-2, smaller and top-aligned, so the estimate always shows.
 * (Doto has no "≈" glyph; this keeps the fallback deliberate.)
 */
export function Approx({ className = "" }: { readonly className?: string }) {
  return (
    <span className={`mr-[0.15em] inline-block align-top font-mono text-[0.45em] leading-none text-ink-2 ${className}`}>
      <span aria-hidden="true">≈</span>
      <span className="sr-only">environ </span>
    </span>
  );
}

/** "22:00" with the colon blinking 1s on / 1s off (static with reduced motion, via the global CSS rule). */
export function Clock({ time = "22:00", className = "" }: { readonly time?: string; readonly className?: string }) {
  const [hours, minutes] = time.split(":");
  return (
    <span className={`tabular ${className}`}>
      <span className="sr-only">{`${hours} h ${minutes}`}</span>
      <span aria-hidden="true">{hours}</span>
      <span aria-hidden="true" className="animate-blink text-oled">:</span>
      <span aria-hidden="true">{minutes}</span>
    </span>
  );
}
