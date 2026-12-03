"use client";
// COPY of website/components/ui/OledScreen.tsx (owner: website) — change it there first.
// Only change: useInView comes from lib/client/hooks (no animation library on the server).
// A real 1-bit screen: a PixelBuffer (128×32 by default) painted into a canvas, cyan on black, refreshed at
// 20 fps like the firmware and only while visible. The draw callback fills the buffer each frame; it may read
// the store with getState() so the screen does not re-render React on every tick.
import { useEffect, useRef, useState } from "react";
import { useInView } from "@/lib/client/hooks/useInView";
import { PixelBuffer, paintIfChanged } from "@/lib/client/oled/buffer";
import { STILL_CLOCK } from "@/lib/client/oled/mascot";
import { useFrame } from "@/lib/client/hooks/useFrame";
import { useReducedMotionSafe } from "@/lib/client/hooks/useReducedMotionSafe";

/**
 * Fills `o` for this frame. `now` = performance.now() (progress, timers); `clock` = animation clock
 * (equals now, or STILL_CLOCK with reduced motion so the mascot holds still).
 */
export type OledDraw = (o: PixelBuffer, now: number, clock: number) => void;

export interface OledScreenProps {
  readonly draw: OledDraw;
  /** Buffer size in screen pixels (128×32 OLED, 32×32 mascot). */
  readonly width?: number;
  readonly height?: number;
  /** Lit pixel colour; OLED cyan by default (maintainer decision). */
  readonly lit?: string;
  /** Background; null for transparent (a mascot drawn on a card). */
  readonly dark?: string | null;
  /** Show the 1px pixel-gap grid of a real OLED (large screens only). */
  readonly hasGrid?: boolean;
  /** When false the clock stays at STILL_CLOCK (e.g. a mood card animates only on hover/focus). */
  readonly isPlaying?: boolean;
  /** Accessible description (role="img"); omit when a sibling text already says what the screen shows. */
  readonly label?: string;
  /** Width classes (defaults to w-full); the height follows the buffer's aspect ratio. */
  readonly className?: string;
}

export function OledScreen({
  draw, width = 128, height = 32, lit = "#8fd8ff", dark = "#000000", hasGrid = false, isPlaying = true, label, className = "",
}: OledScreenProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const isReduced = useReducedMotionSafe();
  const isVisible = useInView(canvasRef, "100px 0px");
  const [scale, setScale] = useState(0);
  const buffer = useRef<PixelBuffer>(null);
  const shown = useRef<Uint8Array>(null);

  // Canvas resolution close to what the display shows: an integer number of device pixels per screen pixel.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const observer = new ResizeObserver(([entry]) => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      setScale(Math.min(10, Math.max(1, Math.ceil((entry.contentRect.width * dpr) / width))));
    });
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [width]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || scale === 0) return;
    canvas.width = width * scale;
    canvas.height = height * scale;
    buffer.current = new PixelBuffer(width, height);
    shown.current = new Uint8Array(width * height).fill(2);   // 2 = nothing painted yet
  }, [scale, width, height]);

  useFrame((now) => {
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx || !buffer.current || !shown.current) return;
    buffer.current.clear();
    draw(buffer.current, now, isReduced || !isPlaying ? STILL_CLOCK : now);
    paintIfChanged(ctx, buffer.current, shown.current, { scale, lit, dark, hasGrid });
  }, isVisible && scale > 0, 20);

  return (
    <canvas
      ref={canvasRef}
      className={`block h-auto ${className || "w-full"}`}
      style={{ aspectRatio: `${width} / ${height}` }}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    />
  );
}

export interface OledFrameProps extends OledScreenProps {
  /** Classes for the bezel (padding, width). */
  readonly frameClassName?: string;
}

/** An OLED in its bezel: black glass, 3px radius, cyan glow. */
export function OledFrame({ frameClassName = "", ...screen }: OledFrameProps) {
  return (
    <div className={`oled-glow rounded-oled border border-rule bg-oled-black p-2 ${frameClassName}`}>
      <OledScreen {...screen} />
    </div>
  );
}
