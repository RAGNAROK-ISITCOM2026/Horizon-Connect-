// Vertical twin of the shared <GlyphStrip> (which is horizontal only): 10×2px capsules every 6px, with a
// cyan fill from the top driven by `value`. Local to this folder because components/ui is not ours to edit.
// The fill is a clip-path (no layout change), like the shared strip. Server-safe; decorative.
import type { CSSProperties } from "react";

const CAPSULES: CSSProperties = {
  backgroundImage: "repeating-linear-gradient(to bottom, currentColor 0 2px, transparent 2px 6px)",
};

export interface VerticalGlyphStripProps {
  /** 0..1 fill, top to bottom. */
  readonly value: number;
  readonly className?: string;
}

export function VerticalGlyphStrip({ value, className = "" }: VerticalGlyphStripProps) {
  const hidden = (1 - Math.min(1, Math.max(0, value))) * 100;
  return (
    <div aria-hidden="true" className={`relative w-2.5 ${className}`}>
      <div className="absolute inset-0 text-dot-dim" style={CAPSULES} />
      <div
        className="absolute inset-0 text-oled transition-[clip-path] duration-150 ease-linear"
        style={{ ...CAPSULES, clipPath: `inset(0 0 ${hidden.toFixed(2)}% 0)` }}
      />
    </div>
  );
}
