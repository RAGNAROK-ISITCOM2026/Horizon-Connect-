"use client";
// COPY of website/lib/hooks/useFrame.ts (owner: website) — change it there first.
// One requestAnimationFrame loop shared by every canvas on the page (OLEDs, LED school, mascots).
// The loop runs only while at least one subscriber is active; browsers already pause rAF in hidden tabs.
import { useEffect, useRef } from "react";

type FrameCallback = (now: number) => void;

const subscribers = new Set<{ current: FrameCallback; fps: number; last: number }>();
let rafId = 0;

function loop(now: number): void {
  subscribers.forEach((sub) => {
    // A small tolerance so a 60 Hz display does not drop every other frame of a 30 fps subscriber.
    if (now - sub.last < 1000 / sub.fps - 4) return;
    sub.last = now;
    sub.current(now);
  });
  rafId = subscribers.size > 0 ? requestAnimationFrame(loop) : 0;
}

/**
 * Calls `callback(performance.now())` on every shared animation frame while `isActive`, at most `fps` times
 * a second (default 60; OLED screens use 20, like the firmware's refresh). The latest callback is always used,
 * so it may close over fresh props without restarting the loop.
 */
export function useFrame(callback: FrameCallback, isActive: boolean, fps = 60): void {
  const ref = useRef<FrameCallback>(callback);
  useEffect(() => {
    ref.current = callback;
  });
  useEffect(() => {
    if (!isActive) return;
    const sub = { current: (now: number) => ref.current(now), fps, last: -Infinity };
    subscribers.add(sub);
    if (!rafId) rafId = requestAnimationFrame(loop);
    return () => {
      subscribers.delete(sub);
    };
  }, [isActive, fps]);
}
