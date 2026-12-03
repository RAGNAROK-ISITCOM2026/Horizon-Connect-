// The whole box as one three.js object graph, plus the per-frame motion (knob spring, press, exploded view,
// see-through lid, ESP32 LED). Kept out of React on purpose: R3F renders `rig.root` as a primitive and calls
// `update()` from its frame loop, so nothing here re-renders React 20 times a second.
import {
  EdgesGeometry, Group, LineBasicMaterial, LineSegments, Mesh, MeshStandardMaterial, Vector3, type Camera, type Object3D, type Raycaster,
} from "three";
import { cubicBezier } from "motion/react";
import { CASE, EXPLODE_OFFSET, EXPLODE_SHIFT_Z, KNOB, PRESS_DEPTH, STEP, type PartKey } from "@/components/box/model/dims";
import { createMaterials, OLED_CYAN, type BoxMaterials } from "@/components/box/model/materials";
import { buildBase, buildLid } from "@/components/box/model/case";
import { buildEsp32, buildOled } from "@/components/box/model/electronics";
import { buildBuzzerPart, buildEncoderPart, buildKnobPart, buildNutPart } from "@/components/box/model/controls";
import { wrap } from "@/components/box/model/helpers";
import { OledTexture } from "@/components/box/model/screen";

/** Knob spring from the spec ({stiffness 320, damping 26}, unit mass), integrated per frame. */
const KNOB_K = 320;
const KNOB_C = 26;
const PRESS_SHOW_MS = 160;
const GHOST_S = 0.7;
const EXPLODE_S = 0.9;
const GHOST_OPACITY = 0.12;
const EDGE_OPACITY = 0.25;
const easeRelay = cubicBezier(0.2, 0, 0, 1);
const easeStack = cubicBezier(0.65, 0, 0.35, 1);

export interface RigInput {
  readonly now: number;
  readonly steps: number;
  /** Rotation of a drag that has not reached the next detent yet (radians, clockwise positive). */
  readonly partialAngle: number;
  readonly isHeld: boolean;
  readonly pressedAt: number;
  readonly isGhost: boolean;
  readonly isExploded: boolean;
  readonly isReduced: boolean;
  readonly isLedOn: boolean;
  readonly isBusy: boolean;
}

export interface RigFrame {
  /** Something is still moving: the caller requests another frame. */
  readonly isAnimating: boolean;
  /** Change of the eased exploded amount this frame (the camera follows the stack by it). */
  readonly explodeDelta: number;
}

const approach = (value: number, target: number, step: number): number =>
  value < target ? Math.min(target, value + step) : Math.max(target, value - step);

export class BoxRig {
  readonly root = new Group();
  readonly parts: Readonly<Record<PartKey, Group>>;
  private readonly materials: BoxMaterials = createMaterials();
  private readonly screen = new OledTexture();
  private readonly knobPivot = new Group();
  private readonly shaftPivot = new Group();
  private readonly decal: Mesh;
  private readonly edgeMaterial = new LineBasicMaterial({ color: "#f2f0eb", transparent: true, opacity: 0, depthWrite: false });
  private hasEdges = false;
  private knob = { angle: 0, velocity: 0, pressY: 0 };
  private ghostT = 0;
  /** The ghostT last written to the materials, so a settled frame costs nothing. */
  private appliedGhostT = 0;
  private explodeT = 0;

  constructor() {
    const m = this.materials;
    const lid = buildLid(m.case);
    this.decal = lid.decal;
    this.parts = {
      base: buildBase(m.case),
      esp: wrap(buildEsp32(m)),
      enc: buildEncoderPart(this.shaftPivot, m),
      oled: wrap(buildOled(m, this.screen.material)),
      buzzer: buildBuzzerPart(m),
      lid: lid.group,
      nut: buildNutPart(m),
      knob: buildKnobPart(this.knobPivot, m),
    };
    // Hung on the wall: case back against the wall (world z = 0), lid facing the room (+z), front edge down.
    const device = new Group();
    device.rotation.x = Math.PI / 2;
    Object.values(this.parts).forEach((part) => device.add(part));
    this.root.add(device);
  }

  /** Repaints the OLED texture; true when its pixels changed. */
  paintScreen(now: number, clock: number): boolean {
    return this.screen.paint(now, clock);
  }

  update(dt: number, input: RigInput): RigFrame {
    const step = Math.min(dt, 1 / 20);
    const isKnobMoving = this.updateKnob(step, input);
    const isGhostMoving = this.updateGhost(step, input);
    const explodeDelta = this.updateExplode(step, input);
    const isLedBlinking = this.updateLed(input);
    return { isAnimating: isKnobMoving || isGhostMoving || explodeDelta !== 0 || isLedBlinking, explodeDelta };
  }

  private updateKnob(dt: number, input: RigInput): boolean {
    const k = this.knob;
    // Clockwise seen from the knob face is a negative rotation about the shaft.
    const target = -(input.steps * STEP + input.partialAngle);
    const isPressShown = input.isHeld || input.now - input.pressedAt < PRESS_SHOW_MS;
    const pressTarget = isPressShown ? -PRESS_DEPTH : 0;
    if (input.isReduced) {
      k.angle = target;
      k.velocity = 0;
      k.pressY = pressTarget;
    } else {
      k.velocity += (-KNOB_K * (k.angle - target) - KNOB_C * k.velocity) * dt;
      k.angle += k.velocity * dt;
      k.pressY += (pressTarget - k.pressY) * (1 - Math.exp(-dt * 30));
      if (Math.abs(k.angle - target) < 1e-4 && Math.abs(k.velocity) < 1e-3) {
        k.angle = target;
        k.velocity = 0;
      }
      if (Math.abs(k.pressY - pressTarget) < 1e-3) k.pressY = pressTarget;
    }
    this.knobPivot.rotation.y = this.shaftPivot.rotation.y = k.angle;
    this.knobPivot.position.y = this.shaftPivot.position.y = k.pressY;
    return k.angle !== target || k.pressY !== pressTarget || (isPressShown && !input.isHeld);
  }

  private updateGhost(dt: number, input: RigInput): boolean {
    const target = input.isGhost ? 1 : 0;
    if (this.ghostT === target && this.appliedGhostT === target) return false;
    if (input.isGhost) this.ensureEdges();
    this.ghostT = input.isReduced ? target : approach(this.ghostT, target, dt / GHOST_S);
    this.appliedGhostT = this.ghostT;
    const e = easeRelay(this.ghostT);
    const caseMat = this.materials.case;
    const isSeeThrough = this.ghostT > 0;
    if (caseMat.transparent !== isSeeThrough) {
      caseMat.transparent = isSeeThrough;
      caseMat.depthWrite = !isSeeThrough;
      caseMat.needsUpdate = true;
    }
    caseMat.opacity = 1 - (1 - GHOST_OPACITY) * e;
    const decalMat = this.decal.material;
    if (!Array.isArray(decalMat)) decalMat.opacity = 1 - 0.75 * e;
    this.edgeMaterial.opacity = EDGE_OPACITY * e;
    this.edgeMaterial.visible = isSeeThrough;
    return this.ghostT !== target;
  }

  /** Ink edges of the case, built once on first use (EdgesGeometry over the lid's grille is not free). */
  private ensureEdges(): void {
    if (this.hasEdges) return;
    this.hasEdges = true;
    const meshes: Mesh[] = [];
    [this.parts.base, this.parts.lid].forEach((g) => g.traverse((o) => {
      if (o instanceof Mesh && o !== this.decal) meshes.push(o);
    }));
    meshes.forEach((mesh) => mesh.add(new LineSegments(new EdgesGeometry(mesh.geometry, 40), this.edgeMaterial)));
  }

  private updateExplode(dt: number, input: RigInput): number {
    const target = input.isExploded ? 1 : 0;
    if (this.explodeT === target) return 0;
    const before = easeStack(this.explodeT);
    this.explodeT = input.isReduced ? target : approach(this.explodeT, target, dt / EXPLODE_S);
    const e = easeStack(this.explodeT);
    (Object.keys(this.parts) as PartKey[]).forEach((key) => {
      this.parts[key].position.y = EXPLODE_OFFSET[key] * e;
    });
    return e - before;
  }

  private updateLed(input: RigInput): boolean {
    const isBlinking = input.isBusy && !input.isReduced;
    const isLit = isBlinking ? Math.floor(input.now / 200) % 2 === 0 : input.isLedOn;
    const led = this.materials.led;
    if (isLit) led.emissive.copy(OLED_CYAN);
    else led.emissive.setHex(0x000000);
    return isBlinking;
  }

  /**
   * Follows the exploded stack: moves the orbit target with it and backs off a little so it stays framed.
   * `target` is the OrbitControls target (mutated in place).
   */
  frameCamera(camera: Camera, target: Vector3, delta: number): void {
    const e = easeStack(this.explodeT), before = e - delta;
    const offset = camera.position.clone().sub(target).multiplyScalar((1 + 0.35 * e) / (1 + 0.35 * before));
    target.z += EXPLODE_SHIFT_Z * delta;
    camera.position.copy(target).add(offset);
  }

  hitsKnob(raycaster: Raycaster): boolean {
    return raycaster.intersectObject(this.knobPivot, true).length > 0;
  }

  /** Screen position (client px) of the knob face centre, for turning by dragging round it. */
  knobScreenCenter(camera: Camera, rect: DOMRect): { readonly x: number; readonly y: number } {
    const center = this.knobPivot.localToWorld(new Vector3(0, KNOB.top, 0)).project(camera);
    return { x: rect.left + ((center.x + 1) / 2) * rect.width, y: rect.top + ((1 - center.y) / 2) * rect.height };
  }

  dispose(): void {
    this.root.traverse((o: Object3D) => {
      if (o instanceof Mesh || o instanceof LineSegments) {
        o.geometry.dispose();
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        mats.forEach((mat) => {
          if (mat instanceof MeshStandardMaterial) mat.map?.dispose();
          mat.dispose();
        });
      }
    });
    this.screen.dispose();
  }
}

/** Height of the case on the wall (world z of its middle): the camera looks here. */
export const CASE_CENTER_Z = (CASE.FLOOR + CASE.WALL_H + CASE.LID) / 2;
