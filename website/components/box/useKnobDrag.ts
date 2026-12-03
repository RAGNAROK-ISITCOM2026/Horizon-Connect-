"use client";
// Turning the 3D knob with the pointer, as in the prototype: drag round the knob face (one detent per 18°),
// click it to press, or scroll over it. Native capture-phase listeners on the canvas wrapper run before
// OrbitControls and R3F, so grabbing the knob never also orbits the camera. Everything else orbits.
import { useEffect, useRef, type RefObject } from "react";
import { useThree } from "@react-three/fiber";
import { Raycaster, Vector2, type Camera } from "three";
import { STEP } from "@/components/box/model/dims";
import type { BoxRig } from "@/components/box/model/BoxRig";

/** A drag must turn this far before it counts as a turn rather than a press. */
const TURN_SLOP = (6 * Math.PI) / 180;
/** Wheel distance (px) per detent. */
const WHEEL_PX = 40;

export interface KnobDragHandlers {
  readonly onTurn: (dir: 1 | -1) => void;
  readonly onPress: () => void;
  /** Any pointer action on the stage (stops the idle drift). */
  readonly onInteract: () => void;
}

/** Read by the frame loop (no React state: it changes on every pointer move). */
export interface KnobDragState {
  isHeld: boolean;
  partialAngle: number;
}

interface GestureDeps {
  readonly el: HTMLElement;
  readonly canvas: HTMLCanvasElement;
  readonly camera: Camera;
  readonly rig: BoxRig;
  readonly state: KnobDragState;
  readonly handlers: RefObject<KnobDragHandlers>;
  readonly invalidate: () => void;
}

/** One pointer gesture on the knob at a time. Methods are bound so they can be used as listeners. */
class KnobGesture {
  private readonly raycaster = new Raycaster();
  private readonly ndc = new Vector2();
  private isActive = false;
  private isTurning = false;
  private center = { x: 0, y: 0 };
  private last = 0;
  private accum = 0;
  private wheel = 0;

  constructor(private readonly d: GestureDeps) {
    // OrbitControls sets touch-action: none, which traps a phone's vertical swipe on the stage. pan-y gives
    // vertical swipes back to the page; horizontal swipes still orbit. (Runs after OrbitControls connects.)
    d.el.style.touchAction = "pan-y";
  }

  private hitsKnob(e: MouseEvent): boolean {
    const rect = this.d.canvas.getBoundingClientRect();
    this.ndc.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(this.ndc, this.d.camera);
    return this.d.rig.hitsKnob(this.raycaster);
  }

  private angleOf(e: PointerEvent): number {
    return Math.atan2(e.clientY - this.center.y, e.clientX - this.center.x);
  }

  private release(isPress: boolean): void {
    this.isActive = false;
    this.d.state.isHeld = false;
    this.d.state.partialAngle = 0;
    this.d.el.style.cursor = "";
    if (isPress) this.d.handlers.current.onPress();
    this.d.invalidate();
  }

  readonly down = (e: PointerEvent): void => {
    this.d.handlers.current.onInteract();
    if (e.button !== 0 || !this.hitsKnob(e)) return;
    e.stopImmediatePropagation();
    e.preventDefault();
    this.d.el.setPointerCapture(e.pointerId);
    this.center = this.d.rig.knobScreenCenter(this.d.camera, this.d.canvas.getBoundingClientRect());
    this.isActive = true;
    this.isTurning = false;
    this.accum = 0;
    this.last = this.angleOf(e);
    this.d.state.isHeld = true;
    this.d.el.style.cursor = "grabbing";
    this.d.invalidate();
  };

  readonly move = (e: PointerEvent): void => {
    if (!this.isActive) {
      if (e.pointerType === "mouse" && e.buttons === 0) this.d.el.style.cursor = this.hitsKnob(e) ? "grab" : "";
      return;
    }
    e.stopImmediatePropagation();
    const a = this.angleOf(e);
    this.accum += Math.atan2(Math.sin(a - this.last), Math.cos(a - this.last));
    this.last = a;
    if (!this.isTurning && Math.abs(this.accum) > TURN_SLOP) this.isTurning = true;
    if (!this.isTurning) return;
    while (this.accum >= STEP) { this.d.handlers.current.onTurn(1); this.accum -= STEP; }
    while (this.accum <= -STEP) { this.d.handlers.current.onTurn(-1); this.accum += STEP; }
    this.d.state.isHeld = false;
    this.d.state.partialAngle = this.accum;
    this.d.invalidate();
  };

  readonly up = (e: PointerEvent): void => {
    if (!this.isActive) return;
    e.stopImmediatePropagation();
    this.release(!this.isTurning);
  };

  /** A cancelled pointer (the page started scrolling on touch) is neither a press nor a turn. */
  readonly cancel = (): void => {
    if (this.isActive) this.release(false);
  };

  readonly scroll = (e: WheelEvent): void => {
    if (!this.hitsKnob(e)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    this.d.handlers.current.onInteract();
    this.wheel += e.deltaY;
    if (Math.abs(this.wheel) < WHEEL_PX) return;
    this.d.handlers.current.onTurn(this.wheel > 0 ? 1 : -1);
    this.wheel = 0;
  };
}

export function useKnobDrag(rig: BoxRig, handlers: KnobDragHandlers): RefObject<KnobDragState> {
  const state = useRef<KnobDragState>({ isHeld: false, partialAngle: 0 });
  const latest = useRef(handlers);
  const gl = useThree((s) => s.gl);
  const camera = useThree((s) => s.camera);
  const connected: unknown = useThree((s) => s.events.connected);
  const invalidate = useThree((s) => s.invalidate);

  useEffect(() => {
    latest.current = handlers;
  });

  useEffect(() => {
    const el = connected instanceof HTMLElement ? connected : gl.domElement;
    const g = new KnobGesture({ el, canvas: gl.domElement, camera, rig, state: state.current, handlers: latest, invalidate });
    const opts = { capture: true } as const;
    el.addEventListener("pointerdown", g.down, opts);
    el.addEventListener("pointermove", g.move, opts);
    el.addEventListener("pointerup", g.up, opts);
    el.addEventListener("pointercancel", g.cancel, opts);
    // Not passive: scrolling over the knob turns it instead of scrolling the page (only over the knob).
    el.addEventListener("wheel", g.scroll, { capture: true, passive: false });
    return () => {
      el.removeEventListener("pointerdown", g.down, opts);
      el.removeEventListener("pointermove", g.move, opts);
      el.removeEventListener("pointerup", g.up, opts);
      el.removeEventListener("pointercancel", g.cancel, opts);
      el.removeEventListener("wheel", g.scroll, opts);
    };
  }, [gl, camera, connected, invalidate, rig]);

  return state;
}
