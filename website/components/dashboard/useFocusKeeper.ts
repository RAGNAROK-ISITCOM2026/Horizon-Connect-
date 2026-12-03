"use client";
// Keeps keyboard users inside the suggestions list when it re-renders. Pressing "Éteindre 4 PC" removes that
// suggestion, and with it the focused button; without this, focus would fall back to <body> and a keyboard
// user would be thrown to the top of the page. Same rule as the prototype: focus the cancel button if there
// is one, else the first button, else the list's heading.
import { useEffect, useRef, type FocusEvent, type RefObject } from "react";

export interface FocusKeeperHandlers {
  readonly onFocus: () => void;
  readonly onBlur: (event: FocusEvent<HTMLElement>) => void;
}

function nextFocusTarget(container: HTMLElement, fallback: HTMLElement | null): HTMLElement | null {
  return container.querySelector<HTMLElement>("[data-cancel]") ?? container.querySelector<HTMLElement>("button") ?? fallback;
}

/**
 * `containerRef` wraps the heading and the list; `renderKey` changes whenever the set of suggestions changes.
 * Spread the returned handlers on the container.
 */
export function useFocusKeeper(
  containerRef: RefObject<HTMLElement | null>,
  headingRef: RefObject<HTMLElement | null>,
  renderKey: string,
): FocusKeeperHandlers {
  const isFocusInside = useRef(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !isFocusInside.current) return;
    const active = document.activeElement;
    if (active && active !== document.body) {
      // Focus is still somewhere real: inside (nothing to do) or the visitor moved on (stop following).
      if (!container.contains(active)) isFocusInside.current = false;
      return;
    }
    nextFocusTarget(container, headingRef.current)?.focus({ preventScroll: true });
  }, [renderKey, containerRef, headingRef]);

  return {
    onFocus: () => {
      isFocusInside.current = true;
    },
    onBlur: (event) => {
      const next = event.relatedTarget as Node | null;
      if (next && event.currentTarget.contains(next)) return;
      const blurred = event.target;
      // A blur because the focused button was removed must keep the flag; a blur because the visitor clicked
      // or tabbed elsewhere must clear it. Only after the commit can we tell the two apart.
      requestAnimationFrame(() => {
        if (blurred.isConnected) isFocusInside.current = false;
      });
    },
  };
}
