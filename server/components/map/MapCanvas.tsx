"use client";
// The LED school, live. The building is laid out once per size and cached in an offscreen canvas; each
// frame blits it and paints only the live parts (room light, 18 monitors, alert markers). It repaints when a
// new snapshot lands, and at 30 fps only while something breathes or blinks — and only while on screen.
// The canvas reads the snapshot store directly in the frame loop: a stream event never re-renders React here.
import { useEffect, useMemo, useRef, type CSSProperties } from "react";
import type { Snapshot } from "@/lib/contract";
import { snapshotStore } from "@/lib/client/live";
import { PC_ORDER, pcsInOrder } from "@/lib/client/derive";
import { isMapAnimating, layoutMap, paintLive, paintStatic, type MapLayout, type MapPc } from "@/lib/client/school/paint";
import { prepareCanvas, useBoxSize, useInView } from "@/lib/client/hooks/useInView";
import { useFrame } from "@/lib/client/hooks/useFrame";
import { useReducedMotionSafe } from "@/lib/client/hooks/useReducedMotionSafe";

/** 8 px: one finer than the page grid, so each monitor is a few readable screen pixels wide. */
export const MAP_PITCH = 8;
const OFF: MapPc = { isOn: false, cpu: null, isStale: false, hasAlert: false };

function mapPcs(snapshot: Snapshot | null): readonly MapPc[] {
  if (!snapshot) return PC_ORDER.map(() => OFF);
  const alerted = new Set(snapshot.alerts.map((a) => a.pcId));
  return pcsInOrder(snapshot).map((pc, i) =>
    pc ? { isOn: pc.isOn, cpu: pc.cpuPercent, isStale: pc.isStale, hasAlert: alerted.has(PC_ORDER[i]) } : OFF,
  );
}

interface Painter {
  layout: MapLayout | null;
  layer: HTMLCanvasElement | null;
  painted: Snapshot | null | undefined;
  pcs: readonly MapPc[];
  lastPaint: number;
}

export function MapCanvas({ label }: { readonly label: string }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const size = useBoxSize(boxRef);
  const isVisible = useInView(boxRef);
  const isReduced = useReducedMotionSafe();
  const painter = useRef<Painter>({ layout: null, layer: null, painted: undefined, pcs: [], lastPaint: 0 });
  const layout = useMemo(() => (size && size.width > 0 ? layoutMap(size.width, size.height, MAP_PITCH) : null), [size]);

  useEffect(() => {
    if (!layout || !size) return;
    const layer = document.createElement("canvas");
    const ctx = prepareCanvas(layer, size);
    if (!ctx) return;
    paintStatic(ctx, layout);
    painter.current = { ...painter.current, layout, layer, painted: undefined };
  }, [layout, size]);

  useFrame((now) => {
    const canvas = canvasRef.current;
    const p = painter.current;
    if (!canvas || !size || !p.layout || !p.layer) return;
    const snapshot = snapshotStore.get();
    if (snapshot !== p.painted) p.pcs = mapPcs(snapshot);
    const frame = { pcs: p.pcs, now, isReduced };
    const isFresh = snapshot !== p.painted;
    if (!isFresh && (!isMapAnimating(frame) || now - p.lastPaint < 33)) return;
    const ctx = prepareCanvas(canvas, size);
    if (!ctx) return;
    paintLive(ctx, p.layout, p.layer, frame);
    p.painted = snapshot;
    p.lastPaint = now;
  }, isVisible && size !== null, 30);

  return (
    <div ref={boxRef} role="img" aria-label={label} className="dot-grid absolute inset-0" style={{ "--dot-pitch": `${MAP_PITCH}px` } as CSSProperties}>
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
    </div>
  );
}
