"use client";
// Whether an element is on screen (plus a margin), so canvases stop repainting when scrolled away.
// The website uses motion's useInView; the server has no animation library, so this is the same idea on a
// bare IntersectionObserver.
import { useEffect, useState, type RefObject } from "react";

export function useInView(ref: RefObject<Element | null>, margin = "200px 0px"): boolean {
  const [isInView, setIsInView] = useState(false);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new IntersectionObserver(([entry]) => setIsInView(entry.isIntersecting), { rootMargin: margin });
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref, margin]);
  return isInView;
}

export interface BoxSize {
  readonly width: number;
  readonly height: number;
  readonly dpr: number;
}

/** The element's content size and the device pixel ratio (capped at 2: 4× the pixels is not worth it). */
export function useBoxSize(ref: RefObject<Element | null>): BoxSize | null {
  const [size, setSize] = useState<BoxSize | null>(null);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      setSize((previous) => (previous && previous.width === width && previous.height === height && previous.dpr === dpr ? previous : { width, height, dpr }));
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);
  return size;
}

/** Sizes a canvas's backing store to its box at the device pixel ratio; returns a context scaled to CSS px. */
export function prepareCanvas(canvas: HTMLCanvasElement, size: BoxSize): CanvasRenderingContext2D | null {
  const width = Math.round(size.width * size.dpr);
  const height = Math.round(size.height * size.dpr);
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  const ctx = canvas.getContext("2d");
  ctx?.setTransform(size.dpr, 0, 0, size.dpr, 0, 0);
  return ctx;
}
