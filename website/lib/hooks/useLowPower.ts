"use client";
// Whether this device should get the light version of the page: LED canvases at 1× and 30 fps, no 3D box
// (the photo with its working knob instead). Decided once per page load from cheap signals, then upgraded to
// true (never back to false) if the first frames turn out slow.
// Hydration-safe like useReducedMotionSafe: the server snapshot is false, the client switches right after.
import { useSyncExternalStore } from "react";

/** Renderers that mean "WebGL drawn by the CPU": a 3D scene there costs seconds per frame. */
const SOFTWARE_RENDERER = /swiftshader|llvmpipe|softpipe|software|microsoft basic render/i;
/** Above this average frame time over the first frames, the device cannot keep the full page smooth. */
const SLOW_FRAME_MS = 25;
const SAMPLE_FRAMES = 30;

interface DeviceHints {
  readonly hardwareConcurrency?: number;
  readonly deviceMemory?: number;
  readonly connection?: { readonly saveData?: boolean };
}

/**
 * True when WebGL is missing, refuses hardware acceleration, or reports a software renderer. Fails CLOSED
 * (true) if probing throws: the light version loses only the 3D box, a wrong "fast" leaves a blank stage.
 */
function hasSlowGraphics(): boolean {
  try {
    const canvas = document.createElement("canvas");
    const options = { failIfMajorPerformanceCaveat: true };
    const gl = (canvas.getContext("webgl2", options) ?? canvas.getContext("webgl", options)) as WebGLRenderingContext | null;
    if (!gl) return true;
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    const renderer = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : "";
    gl.getExtension("WEBGL_lose_context")?.loseContext();   // free the probe context right away
    return SOFTWARE_RENDERER.test(renderer);
  } catch {
    return true;
  }
}

function hasWeakHardware(): boolean {
  const hints = navigator as Navigator & DeviceHints;
  const cores = hints.hardwareConcurrency ?? 8;
  const memoryGb = hints.deviceMemory ?? 8;
  return cores <= 4 || memoryGb <= 4 || hints.connection?.saveData === true;
}

let isLowPower: boolean | null = null;
const listeners = new Set<() => void>();

/** Measures the first frames once; a slow average flips the page to the light version. */
function sampleFrames(): void {
  let count = 0;
  let start = 0;
  const tick = (now: number): void => {
    if (count === 0) start = now;
    if (++count < SAMPLE_FRAMES) return void requestAnimationFrame(tick);
    if ((now - start) / (SAMPLE_FRAMES - 1) <= SLOW_FRAME_MS || isLowPower) return;
    isLowPower = true;
    listeners.forEach((notify) => notify());
  };
  requestAnimationFrame(tick);
}

/** The decision, computed on first use in the browser. Safe to call outside React (e.g. in an observer). */
export function detectLowPower(): boolean {
  if (isLowPower === null) {
    isLowPower = hasWeakHardware() || hasSlowGraphics();
    if (!isLowPower) sampleFrames();
  }
  return isLowPower;
}

function subscribe(onChange: () => void): () => void {
  listeners.add(onChange);
  return () => listeners.delete(onChange);
}

export function useLowPower(): boolean {
  return useSyncExternalStore(subscribe, detectLowPower, () => false);
}
