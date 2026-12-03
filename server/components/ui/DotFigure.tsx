// Dot-matrix figures (Doto). ADAPTED from website/components/ui/DotMatrixText.tsx and
// website/components/dashboard/SweepValue.tsx (owner: website) — keep the look in step; change it there first.
// The website sweeps a whole value with motion/react; the server has no animation library, so each
// character that changed is remounted and lights up row by row in three hard steps (CSS `led-in`), like a
// filament — the unchanged digits hold still, so "1,24 → 1,26" only touches the last digit.
// Server-safe: CSS only, frozen by the global reduced-motion rule.
import type { ReactNode } from "react";

export interface RollValueProps {
  readonly value: string;
  readonly className?: string;
}

export function RollValue({ value, className = "" }: RollValueProps) {
  const chars = [...value];
  return (
    <span className={`inline-flex ${className}`}>
      <span className="sr-only">{value}</span>
      <span aria-hidden="true" className="inline-flex">
        {chars.map((ch, i) => (
          // Keyed from the right (units stay units when the number grows) and by the character itself, so
          // only a changed character remounts and replays its light-up.
          <span key={`${chars.length - i}-${ch}`} className="inline-block animate-led-in whitespace-pre" style={{ animationDelay: `${i * 40}ms` }}>
            {ch}
          </span>
        ))}
      </span>
    </span>
  );
}

export type DotSize = "figure" | "big" | "logo";

const SIZES: Record<DotSize, string> = {
  figure: "text-figure font-extrabold tabular",
  big: "text-[clamp(1.75rem,2.2vw,2.5rem)] leading-none font-extrabold tabular",
  logo: "text-[22px] leading-none font-bold tracking-[0.08em]",
};

export interface DotTextProps {
  readonly children: ReactNode;
  readonly size?: DotSize;
  readonly as?: "span" | "p" | "div" | "h1" | "strong";
  /** Square dots (ROND 0), the screen-pixel look for figures. Default: round LED dots. */
  readonly isSquare?: boolean;
  /** Cyan + glow: only for things that are ON or live. */
  readonly isLive?: boolean;
  readonly className?: string;
}

export function DotText({ children, size = "figure", as: Tag = "span", isSquare = false, isLive = false, className = "" }: DotTextProps) {
  const tone = isLive ? "text-oled glow-text" : "text-ink";
  return <Tag className={`font-dot ${isSquare ? "dot-square" : "dot-round"} ${SIZES[size]} ${tone} ${className}`}>{children}</Tag>;
}

/** The « ≈ » of every estimate: Space Mono, smaller and top-aligned (Doto has no ≈ glyph). COPY of website Approx. */
export function Approx({ className = "" }: { readonly className?: string }) {
  return (
    <span className={`mr-[0.12em] inline-block self-start font-mono text-[0.42em] leading-none text-ink-2 ${className}`}>
      <span aria-hidden="true">≈</span>
      <span className="sr-only">environ </span>
    </span>
  );
}
