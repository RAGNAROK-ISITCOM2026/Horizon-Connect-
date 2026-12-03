// "See the internals" details: corner registration marks and pixel icons. Server-safe.
// CornerMarks and PixelIcon are a COPY of website/components/ui/Technical.tsx (owner: website) — change them
// there first. The dashboard adds its own bitmaps (thermometer, chip, moon, silence, gear, close).
import type { ReactNode } from "react";

/** Four 8px "L" marks at the corners of a panel, like a technical drawing. Parent must be `relative`. */
export function CornerMarks({ className = "text-ink-3" }: { readonly className?: string }) {
  const corner = "absolute h-2 w-2 border-current";
  return (
    <span aria-hidden="true" className={`pointer-events-none absolute inset-0 ${className}`}>
      <span className={`${corner} left-0 top-0 border-l border-t`} />
      <span className={`${corner} right-0 top-0 border-r border-t`} />
      <span className={`${corner} bottom-0 left-0 border-b border-l`} />
      <span className={`${corner} bottom-0 right-0 border-b border-r`} />
    </span>
  );
}

export type PixelIconName = "check" | "lock" | "bolt" | "thermo" | "chip" | "moon" | "silence" | "gear" | "close";

/** Bitmaps, 1 = lit. */
const ICONS: Record<PixelIconName, readonly string[]> = {
  check: ["00001", "00010", "10100", "01000", "00000"],
  lock: ["0011100", "0100010", "0100010", "1111111", "1110111", "1110111", "1111111"],
  bolt: ["00110", "01100", "11000", "11110", "00110", "01100", "11000"],
  thermo: ["00100", "01010", "01010", "01110", "01110", "11111", "11111", "01110"],
  chip: ["0101010", "1111111", "0100010", "1101011", "0100010", "1111111", "0101010"],
  moon: ["0011100", "0110000", "1100000", "1100000", "1100000", "0110000", "0011100"],
  silence: ["1000001", "0100010", "0011100", "0010100", "0011100", "0100010", "1000001"],
  gear: ["0010100", "0111110", "1100011", "0100010", "1100011", "0111110", "0010100"],
  close: ["1000001", "0100010", "0010100", "0001000", "0010100", "0100010", "1000001"],
};

export interface PixelIconProps {
  readonly name: PixelIconName;
  /** Rendered width in px (each bitmap pixel scales evenly). */
  readonly size?: number;
  readonly className?: string;
  /** Accessible name; decorative when omitted. */
  readonly label?: string;
}

export function PixelIcon({ name, size = 14, className = "", label }: PixelIconProps) {
  const rows = ICONS[name];
  const w = rows[0].length;
  const h = rows.length;
  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      width={size}
      height={(size * h) / w}
      shapeRendering="crispEdges"
      className={`inline-block shrink-0 fill-current ${className}`}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {rows.flatMap((row, y) => [...row].map((bit, x) => (bit === "1" ? <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} /> : null)))}
    </svg>
  );
}

/** Space Mono, uppercase, tracked, ink-3. */
export function MonoLabel({ children, className = "", as: Tag = "p" }: { readonly children: ReactNode; readonly className?: string; readonly as?: "p" | "span" | "h2" | "h3" | "dt" }) {
  return <Tag className={`label-mono ${className}`}>{children}</Tag>;
}
