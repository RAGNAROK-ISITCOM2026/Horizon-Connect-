"use client";
// The live 3D box inside the R3F canvas: the ported model, the knob wired to the shared demo store, the OLED
// texture fed by drawLiveBox, the orbit camera and the callouts. The canvas renders on demand: a frame is
// requested only when the screen's pixels change, the store changes, or something is still moving.
import { useEffect, useRef, useState, type ComponentRef, type RefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { useFrame as useSharedFrame } from "@/lib/hooks/useFrame";
import { STILL_CLOCK } from "@/lib/oled/mascot";
import { BOX_ROOM, countOn } from "@/lib/demo/rooms";
import { getState, pressKnob, turnKnob, useDemo } from "@/lib/demo/useDemo";
import { BoxRig, CASE_CENTER_Z } from "@/components/box/model/BoxRig";
import { useKnobDrag } from "@/components/box/useKnobDrag";
import { Callouts } from "@/components/box/Callouts";

type Controls = ComponentRef<typeof OrbitControls>;

/** Orbit limits from the spec: azimuth ±35°, polar 70–100°, no zoom, no pan. */
const AZIMUTH = (35 * Math.PI) / 180;
const POLAR_MIN = (70 * Math.PI) / 180;
const POLAR_MAX = (100 * Math.PI) / 180;
/** Idle drift: a slow sway whose top speed is 0.4°/s, so the box feels alive without asking for attention. */
const DRIFT_AMPLITUDE = (10 * Math.PI) / 180;
const DRIFT_OMEGA = ((0.4 * Math.PI) / 180) / DRIFT_AMPLITUDE;
/** A stable array: the exploded view moves the live target, and a re-render must not reset it. */
const TARGET: [number, number, number] = [0, 0, CASE_CENTER_Z];

export interface BoxSceneProps {
  readonly isGhost: boolean;
  readonly isExploded: boolean;
  readonly isReduced: boolean;
  /** The stage is on screen: the OLED texture repaints only then. */
  readonly isActive: boolean;
  /** No one has touched the stage yet (and motion is allowed): the camera sways slowly. */
  readonly isDrifting: boolean;
  readonly onInteract: () => void;
  readonly onReady: () => void;
}

/** Paints the OLED texture at the firmware's 20 fps and sways the camera while idle. */
function useScreenAndDrift(rig: BoxRig, controls: RefObject<Controls | null>, props: BoxSceneProps): void {
  const invalidate = useThree((s) => s.invalidate);
  const drift = useRef<{ start: number; base: number } | null>(null);

  useSharedFrame((now) => {
    if (rig.paintScreen(now, props.isReduced ? STILL_CLOCK : now)) invalidate();
  }, props.isActive, 20);

  const isSwaying = props.isDrifting && props.isActive;
  // Restart from wherever the camera is when the sway resumes, so it never jumps.
  useEffect(() => {
    if (!isSwaying) drift.current = null;
  }, [isSwaying]);

  useSharedFrame((now) => {
    const c = controls.current;
    if (!c) return;
    drift.current ??= { start: now, base: c.getAzimuthalAngle() };
    const t = (now - drift.current.start) / 1000;
    c.setAzimuthalAngle(drift.current.base + DRIFT_AMPLITUDE * Math.sin(DRIFT_OMEGA * t));
  }, isSwaying, 12);
}

export function BoxScene(props: BoxSceneProps) {
  const { isGhost, isExploded, isReduced, onInteract, onReady } = props;
  const [rig] = useState(() => new BoxRig());
  const controls = useRef<Controls>(null);
  const isReady = useRef(false);
  const state = useDemo();
  const invalidate = useThree((s) => s.invalidate);
  const drag = useKnobDrag(rig, { onTurn: turnKnob, onPress: pressKnob, onInteract });
  useScreenAndDrift(rig, controls, props);

  useEffect(() => () => rig.dispose(), [rig]);
  // Any change of the demo (from this box, the side buttons or the dashboard) or of a toggle needs a frame.
  useEffect(() => {
    invalidate();
  }, [state, isGhost, isExploded, invalidate]);

  useFrame((frame, dt) => {
    const { box, rooms } = getState();
    const result = rig.update(dt, {
      now: performance.now(),
      steps: box.steps,
      partialAngle: drag.current.partialAngle,
      isHeld: drag.current.isHeld,
      pressedAt: box.pressedAt,
      isGhost,
      isExploded,
      isReduced,
      isLedOn: countOn(rooms[BOX_ROOM].pcs) > 0,
      isBusy: box.busy !== null,
    });
    const c = controls.current;
    if (result.explodeDelta !== 0 && c) {
      rig.frameCamera(frame.camera, c.target, result.explodeDelta);
      c.update();
    }
    if (result.isAnimating) frame.invalidate();
    if (!isReady.current) {
      isReady.current = true;
      onReady();
    }
  });

  const mode = isExploded ? "exploded" : isGhost ? "inside" : null;
  return (
    <>
      <primitive object={rig.root} />
      <Callouts rig={rig} mode={mode} isReduced={isReduced} />
      <OrbitControls
        ref={controls}
        makeDefault
        target={TARGET}
        enableZoom={false}
        enablePan={false}
        enableDamping={!isReduced}
        dampingFactor={0.08}
        rotateSpeed={0.6}
        minAzimuthAngle={-AZIMUTH}
        maxAzimuthAngle={AZIMUTH}
        minPolarAngle={POLAR_MIN}
        maxPolarAngle={POLAR_MAX}
        onStart={onInteract}
      />
    </>
  );
}
