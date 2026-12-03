// Geometry helpers for the box model, ported from controller-3d-front.html. Plain three.js, no React.
import {
  BoxGeometry, CanvasTexture, CylinderGeometry, ExtrudeGeometry, Group, InstancedMesh, Matrix4, Mesh,
  MeshStandardMaterial, PlaneGeometry, SRGBColorSpace, type Material, type Path, type Shape,
} from "three";
import { HDR, PIN, PITCH } from "@/components/box/model/dims";

export type Vec3 = readonly [number, number, number];

/** A box resting on `base` (its bottom face at base y). */
export function slab(size: Vec3, mat: Material | Material[], base: Vec3): Mesh {
  const m = new Mesh(new BoxGeometry(size[0], size[1], size[2]), mat);
  m.position.set(base[0], base[1] + size[1] / 2, base[2]);
  return m;
}

export interface CylinderSpec {
  readonly r: number;
  readonly rTop?: number;
  readonly h: number;
  readonly seg?: number;
}

/** A vertical cylinder resting on `base`. */
export function cylinder({ r, rTop, h, seg = 48 }: CylinderSpec, mat: Material, base: Vec3): Mesh {
  const m = new Mesh(new CylinderGeometry(rTop ?? r, r, h, seg), mat);
  m.position.set(base[0], base[1] + h / 2, base[2]);
  return m;
}

export interface RoundedRect {
  readonly cx: number;
  readonly cy: number;
  readonly w: number;
  readonly h: number;
  readonly r: number;
}

export function traceRoundedRect<T extends Path>(p: T, { cx, cy, w, h, r }: RoundedRect): T {
  const x0 = cx - w / 2, y0 = cy - h / 2, x1 = cx + w / 2, y1 = cy + h / 2, Q = Math.PI / 2;
  p.moveTo(x0 + r, y0);
  p.lineTo(x1 - r, y0);
  p.absarc(x1 - r, y0 + r, r, -Q, 0, false);
  p.lineTo(x1, y1 - r);
  p.absarc(x1 - r, y1 - r, r, 0, Q, false);
  p.lineTo(x0 + r, y1);
  p.absarc(x0 + r, y1 - r, r, Q, 2 * Q, false);
  p.lineTo(x0, y0 + r);
  p.absarc(x0 + r, y0 + r, r, 2 * Q, 3 * Q, false);
  return p;
}

/** Extrudes a shape drawn in the XZ plane upward (+y); the bottom ends at y = 0. */
export function extrudeUp(shape: Shape, depth: number, bevel = 0): ExtrudeGeometry {
  const geo = new ExtrudeGeometry(shape, {
    depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 32,
  });
  geo.rotateX(-Math.PI / 2);
  if (bevel) geo.translate(0, bevel, 0);
  return geo;
}

export function canvasTexture(width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void): CanvasTexture {
  const c = document.createElement("canvas");
  c.width = width;
  c.height = height;
  const ctx = c.getContext("2d");
  if (ctx) draw(ctx);
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export interface DecalFrame {
  /** Canvas pixels per millimetre. */
  readonly s: number;
  readonly w: number;
  readonly d: number;
}

/** A printed layer (silkscreen, lid print) lying flat on a surface at height y. */
export function decalPlane([w, d]: readonly [number, number], y: number, draw: (ctx: CanvasRenderingContext2D, f: DecalFrame) => void): Mesh {
  const s = 12;
  const tex = canvasTexture(Math.round(w * s), Math.round(d * s), (ctx) => draw(ctx, { s, w, d }));
  const mat = new MeshStandardMaterial({
    map: tex, transparent: true, roughness: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2,
  });
  const m = new Mesh(new PlaneGeometry(w, d).rotateX(-Math.PI / 2), mat);
  m.position.y = y + 0.02;
  return m;
}

/** Centres of `count` pins at the 2.54 mm pitch along x or z. */
export function linePositions(count: number, axis: "x" | "z"): Array<readonly [number, number]> {
  return Array.from({ length: count }, (_, i) => {
    const d = (i - (count - 1) / 2) * PITCH;
    return axis === "x" ? ([d, 0] as const) : ([0, d] as const);
  });
}

/** One instanced mesh for a whole row of pins (one draw call instead of 15). */
export function pinMesh(centers: readonly Vec3[], size: Vec3, gold: Material): InstancedMesh {
  const mesh = new InstancedMesh(new BoxGeometry(size[0], size[1], size[2]), gold, centers.length);
  const mat4 = new Matrix4();
  centers.forEach((c, i) => mesh.setMatrixAt(i, mat4.makeTranslation(c[0], c[1], c[2])));
  return mesh;
}

export interface HeaderMaterials {
  readonly plastic: Material;
  readonly gold: Material;
}

/** Male header soldered with its pins pointing down under the PCB. */
export function headerDown(count: number, center: Vec3, axis: "x" | "z", pcbT: number, mats: HeaderMaterials): Group {
  const g = new Group();
  const len = count * PITCH;
  g.add(slab(axis === "x" ? [len, HDR.body, PITCH] : [PITCH, HDR.body, len], mats.plastic, [0, -HDR.body, 0]));
  const top = pcbT + 1, bottom = -HDR.body - HDR.pin;
  const centers = linePositions(count, axis).map(([x, z]) => [x, (top + bottom) / 2, z] as const);
  g.add(pinMesh(centers, [PIN, top - bottom, PIN], mats.gold));
  g.position.set(center[0], center[1], center[2]);
  return g;
}

/** Wraps an object in a group, so the exploded-view offset never fights the object's own transform. */
export function wrap(child: Group | Mesh): Group {
  const g = new Group();
  g.add(child);
  return g;
}
