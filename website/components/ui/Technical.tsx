// "See the internals" details: corner registration marks, spec lists with dotted leaders, pixel icons.
// Server-safe.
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

export interface SpecRow {
  readonly label: ReactNode;
  readonly value: ReactNode;
  /** Live value (cyan): data that is ON, e.g. an agent reading. */
  readonly isLive?: boolean;
}

/** LABEL ·········· VALUE rows as a <dl>. On small screens the value wraps under its label. */
export function SpecList({ rows, className = "" }: { readonly rows: readonly SpecRow[]; readonly className?: string }) {
  return (
    <dl className={`divide-y divide-rule ${className}`}>
      {rows.map((row, i) => (
        <div key={i} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 py-3">
          <dt className="label-mono">{row.label}</dt>
          <span aria-hidden="true" className="hidden min-w-6 flex-1 translate-y-[-3px] border-b border-dotted border-rule-strong sm:block" />
          <dd className={`font-mono text-data tabular ${row.isLive ? "text-oled" : "text-ink"}`}>{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export type PixelIconName = "check" | "lock" | "bolt";

/** Bitmaps (1 = lit). Check 5×5, lock 7×7, bolt 5×7. */
const ICONS: Record<PixelIconName, readonly string[]> = {
  check: ["00001", "00010", "10100", "01000", "00000"],
  lock: ["0011100", "0100010", "0100010", "1111111", "1110111", "1110111", "1111111"],
  bolt: ["00110", "01100", "11000", "11110", "00110", "01100", "11000"],
};

export interface PixelIconProps {
  readonly name: PixelIconName;
  /** Rendered size in px (each bitmap pixel scales evenly). */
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
      className={`inline-block fill-current ${className}`}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {rows.flatMap((row, y) => [...row].map((bit, x) => (bit === "1" ? <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} /> : null)))}
    </svg>
  );
}
