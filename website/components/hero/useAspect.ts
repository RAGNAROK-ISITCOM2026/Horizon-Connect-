"use client";
// Width / height of a box, as state (for DOM positions such as the window callouts) and as a ref (for canvas
// getters read every frame). The state is rounded to 0.01 so a phone's URL bar sliding in and out (a few px
// of height) does not re-render React on every frame of the resize.
import { useEffect, useRef, useState, type RefObject } from "react";

export function useAspect(boxRef: RefObject<HTMLElement | null>): readonly [number, RefObject<number>] {
  const [aspect, setAspect] = useState(0);
  const aspectRef = useRef(16 / 9);
  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (width <= 0 || height <= 0) return;
      aspectRef.current = width / height;
      setAspect(Math.round((width / height) * 100) / 100);
    });
    observer.observe(box);
    return () => observer.disconnect();
  }, [boxRef]);
  return [aspect, aspectRef];
}
