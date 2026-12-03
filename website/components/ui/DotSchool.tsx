"use client";
// The school at night drawn as an LED panel (main motif). Used by the hero story, the dashboard map and the
// finale. Off LEDs are the CSS dot grid behind; the canvas paints only lit dots (lib/school/paint.ts).
// It repaints only while visible, and only when something changed or is animating (breathing, collapse, boot).
import { useEffect, useRef, useState, type RefObject } from "react";
import { useInView } from "motion/react";
import type { Camera, Live, Room } from "@/lib/types";
import { pcState } from "@/lib/demo/rooms";
import { DEFAULT_CAMERA } from "@/lib/school/geometry";
import { isAnimating, paintSchool } from "@/lib/school/paint";
import { useFrame } from "@/lib/hooks/useFrame";
import { useReducedMotionSafe } from "@/lib/hooks/useReducedMotionSafe";
import { useLowPower } from "@/lib/hooks/useLowPower";

export interface DotSchoolProps {
  /** The rooms to show (store state, or a scripted state such as storyRoomsAt(p)). */
  readonly rooms: Live<readonly Room[]>;
  readonly camera?: Live<Camera>;
  /** 0..1, how many stars are out (finale: FinaleView.darkness). */
  readonly stars?: Live<number>;
  /** 0..1, opacity of the whole panel (the story fades the building back while the box is in front). */
  readonly opacity?: Live<number>;
  /** Text composed from the grid's own dots (5×7 font, ASCII uppercase, e.g. "BONNE NUIT"), or null. */
  readonly message?: Live<string | null>;
  /** Raster power-on the first time the panel becomes visible (hero only). Skipped with reduced motion. */
  readonly boot?: boolean;
  /** Accessible description; when omitted the panel is decorative (aria-hidden). */
  readonly label?: string;
  readonly className?: string;
}

const read = <T,>(value: Live<T>): T => (typeof value === "function" ? (value as () => T)() : value);

/** Same pitch as the CSS `dot-grid` utility (10 px ≥ 1024, 8 px ≥ 640, else 7 px). */
const pitchFor = (viewportWidth: number): number => (viewportWidth >= 1024 ? 10 : viewportWidth >= 640 ? 8 : 7);

interface Size { readonly width: number; readonly height: number; readonly pitch: number; readonly dpr: number }

function useCanvasSize(boxRef: RefObject<HTMLDivElement | null>, isLowPower: boolean): Size | null {
  const [size, setSize] = useState<Size | null>(null);
  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    // Low power paints at 1×: a full-screen canvas at 2× is four times the pixels for the CPU to fill.
    const maxDpr = isLowPower ? 1 : 2;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setSize({ width, height, pitch: pitchFor(window.innerWidth), dpr: Math.min(maxDpr, window.devicePixelRatio || 1) });
    });
    observer.observe(box);
    return () => observer.disconnect();
  }, [boxRef, isLowPower]);
  return size;
}

/**
 * The wrapper must be positioned for the canvas inside it, but a caller's own `absolute`/`fixed` must win:
 * Tailwind emits `.relative` after `.absolute`, so adding both collapsed the hero and dashboard panels to 0 px.
 */
const positionFor = (className: string): string => (/(^|\s)(absolute|fixed|sticky)(\s|$)/.test(className) ? "" : "relative");

export function DotSchool({ rooms, camera = DEFAULT_CAMERA, stars = 0, opacity = 1, message = null, boot = false, label, className = "" }: DotSchoolProps) {
  const boxRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const isReduced = useReducedMotionSafe();
  const isLowPower = useLowPower();
  const isVisible = useInView(boxRef, { margin: "200px 0px" });
  const size = useCanvasSize(boxRef, isLowPower);
  const memo = useRef({ key: "", states: [] as string[], dying: new Map<number, number>(), bootStart: null as number | null, lastPaint: 0 });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !size) return;
    canvas.width = Math.round(size.width * size.dpr);
    canvas.height = Math.round(size.height * size.dpr);
    memo.current.key = "";   // force a repaint at the new size
  }, [size]);

  useFrame((now) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx || !size) return;
    const m = memo.current;
    if (boot && !isReduced && m.bootStart === null) m.bootStart = now;
    const frameRooms = read(rooms);
    trackDying(frameRooms, now, isReduced, m);
    const cam = read(camera);
    const frame = {
      width: size.width, height: size.height, pitch: size.pitch, rooms: frameRooms, camera: cam,
      stars: read(stars), message: read(message), now, dyingSince: m.dying, isReduced,
      bootElapsed: m.bootStart === null ? null : now - m.bootStart,
    };
    canvas.style.opacity = String(read(opacity));
    const key = `${cam.x.toFixed(2)}|${cam.y.toFixed(2)}|${cam.zoom.toFixed(4)}|${frame.stars.toFixed(3)}|${frame.message}|${m.states.join()}`;
    // Low power skips the breathing repaints (lit windows hold still); scroll, collapse and boot still repaint.
    const isMoving = isAnimating({ ...frame, isReduced: isReduced || isLowPower });
    // Breathing alone repaints at ~30 fps; camera moves, collapses and boot repaint every frame.
    if (key === m.key && (!isMoving || now - m.lastPaint < 33)) return;
    m.key = key;
    m.lastPaint = now;
    ctx.setTransform(size.dpr, 0, 0, size.dpr, 0, 0);
    paintSchool(ctx, frame);
  }, isVisible && size !== null, isLowPower ? 30 : 60);

  return (
    <div
      ref={boxRef}
      className={`dot-grid ${positionFor(className)} overflow-hidden ${className}`}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
    </div>
  );
}

/** Remembers when each PC went from lit to off, for the 240 ms tube collapse. */
function trackDying(rooms: readonly Room[], now: number, isReduced: boolean, m: { states: string[]; dying: Map<number, number> }): void {
  const states = rooms.flatMap((room) => room.pcs.map(pcState));
  states.forEach((state, i) => {
    const previous = m.states[i];
    if (!isReduced && previous && previous !== "off" && state === "off") m.dying.set(i, now);
    if (state !== "off") m.dying.delete(i);
  });
  m.states = states;
}
