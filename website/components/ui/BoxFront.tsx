"use client";
// The box seen from the front: the real render (ragnarok-box-front.png) with a live OLED laid exactly over its
// screen and a knob that turns. Measured overlay positions (from the prototype):
//   screen: left 24.738 %, top 44.755 %, width 31.091 %, ratio 4:1
//   knob:   left 62.33 %, top 29.17 %, width 29.9 % (centre 77.28 % / 49.15 %); the knob face is the same PNG
//           used as a cropped background, so rotating it turns the real knob.
// Interactive when `knob` is given: drag sideways to turn (28px per detent), tap/Enter/Space to press,
// arrows to turn. No wheel input: React wheel listeners are passive, so the page would scroll at the same time.
import { useRef, type KeyboardEvent, type PointerEvent } from "react";
import Image from "next/image";
import { OledScreen, type OledDraw } from "@/components/ui/OledScreen";
import { knobDegrees } from "@/lib/demo/box";
import { useReducedMotionSafe } from "@/lib/hooks/useReducedMotionSafe";

const DRAG_PX = 28;
const KNOB_POS = { left: "62.33%", top: "29.17%", width: "29.9%" } as const;

export interface KnobControls {
  readonly onTurn: (dir: 1 | -1) => void;
  readonly onPress: () => void;
  /** Accessible name, e.g. "Bouton de la boîte du Labo B. Les flèches gauche et droite le tournent, Entrée l'enfonce." */
  readonly label: string;
  /** id of the visually hidden aria-live text that speaks the screen. */
  readonly describedBy?: string;
}

export interface BoxFrontProps {
  readonly draw: OledDraw;
  /** Detents turned (signed); 18° each. */
  readonly knobSteps: number;
  /** performance.now() of the last press: replays the red press ring (an action). */
  readonly pressedAt?: number;
  readonly knob?: KnobControls;
  readonly alt: string;
  readonly priority?: boolean;
  readonly sizes?: string;
  /** Cyan halo behind the screen. */
  readonly hasHalo?: boolean;
  readonly className?: string;
}

function useKnobInput(knob: KnobControls | undefined) {
  const drag = useRef<{ x: number; moved: boolean } | null>(null);
  if (!knob) return {};
  return {
    onPointerDown: (e: PointerEvent<HTMLButtonElement>) => {
      drag.current = { x: e.clientX, moved: false };
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    onPointerMove: (e: PointerEvent<HTMLButtonElement>) => {
      const d = drag.current;
      if (!d) return;
      const steps = Math.trunc((e.clientX - d.x) / DRAG_PX);
      if (steps === 0) return;
      d.moved = true;
      d.x += steps * DRAG_PX;
      knob.onTurn(steps > 0 ? 1 : -1);
    },
    onPointerCancel: () => {
      drag.current = null;
    },
    onClick: () => {
      // A drag turns the knob; only a tap (or Enter/Space) presses it.
      const wasDrag = drag.current?.moved === true;
      drag.current = null;
      if (!wasDrag) knob.onPress();
    },
    onKeyDown: (e: KeyboardEvent<HTMLButtonElement>) => {
      if (e.key === "ArrowLeft" || e.key === "ArrowDown") knob.onTurn(-1);
      else if (e.key === "ArrowRight" || e.key === "ArrowUp") knob.onTurn(1);
      else return;
      e.preventDefault();
    },
  };
}

export function BoxFront({ draw, knobSteps, pressedAt, knob, alt, priority = false, sizes = "(min-width: 1024px) 40vw, 92vw", hasHalo = true, className = "" }: BoxFrontProps) {
  const isReduced = useReducedMotionSafe();
  const handlers = useKnobInput(knob);
  const knobStyle = {
    ...KNOB_POS,
    transform: `rotate(${knobDegrees(knobSteps)}deg)`,
    background: "url('/images/ragnarok-box-front.png') 88.92% 48.59% / 334.4% auto no-repeat",
  };
  const knobClass = "absolute aspect-square rounded-full border-0 p-0 [touch-action:pan-y] transition-transform duration-200 ease-[cubic-bezier(0.3,1.4,0.5,1)]";

  return (
    <div className={`relative ${className}`}>
      {hasHalo ? (
        <div aria-hidden="true" className="pointer-events-none absolute -inset-x-[18%] -inset-y-[22%] rounded-full bg-[radial-gradient(closest-side,rgb(143_216_255/0.2),rgb(143_216_255/0.05)_55%,transparent)]" />
      ) : null}
      <Image
        src="/images/ragnarok-box-front.png"
        width={1200}
        height={898}
        alt={alt}
        priority={priority}
        sizes={sizes}
        className="relative h-auto w-full drop-shadow-[0_34px_44px_rgba(0,0,0,0.65)]"
      />
      <div className="absolute aspect-[4/1]" style={{ left: "24.738%", top: "44.755%", width: "31.091%" }}>
        <OledScreen draw={draw} className="h-full w-full" />
      </div>
      {knob ? (
        <button
          type="button"
          aria-label={knob.label}
          aria-describedby={knob.describedBy}
          className={`${knobClass} focus-visible:outline-offset-[6px]`}
          style={knobStyle}
          {...handlers}
        />
      ) : (
        <div aria-hidden="true" className={knobClass} style={knobStyle} />
      )}
      {pressedAt !== undefined && pressedAt > 0 && !isReduced ? (
        // An action, so the ring is signal red, drawn as dots. Re-keyed on every press to replay.
        <span
          key={pressedAt}
          aria-hidden="true"
          className="pointer-events-none absolute aspect-square w-[44%] rounded-full border-2 border-dotted border-signal animate-[ring-out_520ms_cubic-bezier(0.16,1,0.3,1)_forwards]"
          style={{ left: "77.28%", top: "49.15%" }}
        />
      ) : null}
    </div>
  );
}
