// The printed case: base (floor with keyholes, walls, USB-C bezel, inner posts) and lid (bevelled, with the
// screen window, knob hole and sound grille). Ported from controller-3d-front.html.
import { ExtrudeGeometry, Group, Mesh, Path, Shape, type Material } from "three";
import { BUZZER, CASE, ENC, ESP, KEYHOLE, KNOB, OLED, USB_MOUTH, USB_Y, USB_Z } from "@/components/box/model/dims";
import { cylinder, decalPlane, extrudeUp, slab, traceRoundedRect, type DecalFrame } from "@/components/box/model/helpers";

/** Raised stadium bezel round the USB-C opening, chamfered so the plug is guided in. */
function usbBezel(mat: Material): Mesh {
  const b = 0.35, { w, h } = USB_MOUTH, rim = 3.2;
  const s = traceRoundedRect(new Shape(), { cx: 0, cy: 0, w: w + rim, h: h + rim, r: (h + rim) / 2 });
  s.holes.push(traceRoundedRect(new Path(), { cx: 0, cy: 0, w: w + 2 * b, h: h + 2 * b, r: h / 2 + b }));
  const geo = new ExtrudeGeometry(s, { depth: 0.5, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 3, curveSegments: 24 });
  geo.rotateY(-Math.PI / 2);   // extrude outward (-x) from the left wall's outer face
  const m = new Mesh(geo, mat);
  m.position.set(-CASE.W / 2, USB_Y, USB_Z);
  return m;
}

function cornerWall(sx: number, sz: number, mat: Material): Mesh {
  const { W, D, R, T, FLOOR, WALL_H } = CASE;
  const c = Math.atan2(-sz, sx), q = Math.PI / 4;
  const s = new Shape();
  s.absarc(0, 0, R, c - q, c + q, false);
  s.absarc(0, 0, R - T, c + q, c - q, true);
  s.closePath();
  const m = new Mesh(extrudeUp(s, WALL_H), mat);
  m.position.set(sx * (W / 2 - R), FLOOR, sz * (D / 2 - R));
  return m;
}

/** A short (left/right) wall with openings. Hole paths use u = -z, v = y; xFace is the wall's -x face. */
function sideWallGeometry(holes: Path[], xFace: number): ExtrudeGeometry {
  const { D, R, T, FLOOR, WALL_H } = CASE, half = D / 2 - R;
  const s = new Shape();
  s.moveTo(-half, FLOOR);
  s.lineTo(half, FLOOR);
  s.lineTo(half, FLOOR + WALL_H);
  s.lineTo(-half, FLOOR + WALL_H);
  s.closePath();
  s.holes.push(...holes);
  const geo = new ExtrudeGeometry(s, { depth: T, bevelEnabled: false, curveSegments: 32 });
  geo.rotateY(Math.PI / 2);
  geo.translate(xFace, 0, 0);
  return geo;
}

function innerFixtures(mat: Material): Mesh[] {
  const out: Mesh[] = [];
  // Closed pockets behind the keyhole slots, so the screw heads never reach the electronics.
  for (const x of KEYHOLE.xs) out.push(slab([9, 1.2, 12], mat, [x, CASE.FLOOR, KEYHOLE.z - 1.5]));
  // The DevKit has no mounting holes: two printed posts hold it up between the header rows.
  for (const x of [ESP.x - 12, ESP.x + 12]) out.push(cylinder({ r: 2.2, h: ESP.y - CASE.FLOOR }, mat, [x, CASE.FLOOR, 0]));
  return out;
}

/** One keyhole outline in floor-shape coordinates (shape y = -case z): head circle + narrow slot. */
function keyholePath(cx: number, zk: number): Path {
  const { r, slot, len } = KEYHOLE, cy = -zk, a = Math.asin(slot / r), p = new Path();
  p.moveTo(cx + slot, cy + r * Math.cos(a));
  p.lineTo(cx + slot, cy + len);
  p.absarc(cx, cy + len, slot, 0, Math.PI, false);
  p.lineTo(cx - slot, cy + r * Math.cos(a));
  p.absarc(cx, cy, r, Math.PI / 2 + a, Math.PI / 2 - a + Math.PI * 2, false);
  return p;
}

export function buildBase(mat: Material): Group {
  const { W, D, R, T, FLOOR, WALL_H } = CASE, g = new Group();
  const floor = traceRoundedRect(new Shape(), { cx: 0, cy: 0, w: W, h: D, r: R });
  floor.holes.push(...KEYHOLE.xs.map((x) => keyholePath(x, KEYHOLE.z)));
  g.add(new Mesh(extrudeUp(floor, FLOOR), mat));
  const usbHole = traceRoundedRect(new Path(), { cx: -USB_Z, cy: USB_Y, w: USB_MOUTH.w, h: USB_MOUTH.h, r: USB_MOUTH.h / 2 });
  for (const sz of [-1, 1]) g.add(slab([W - 2 * R, WALL_H, T], mat, [0, FLOOR, sz * (D / 2 - T / 2)]));   // back, front
  g.add(new Mesh(sideWallGeometry([usbHole], -W / 2), mat), usbBezel(mat));                              // left
  g.add(slab([T, WALL_H, D - 2 * R], mat, [W / 2 - T / 2, FLOOR, 0]));                                    // right
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(cornerWall(sx, sz, mat));
  g.add(...innerFixtures(mat));
  return g;
}

/** The lid print: a thin frame round the screen window and the project mark in the front-left corner. */
function drawLidArt(ctx: CanvasRenderingContext2D, { s, w, d }: DecalFrame): void {
  const at = (x: number, z: number): [number, number] => [(x + w / 2) * s, (z + d / 2) * s];
  ctx.strokeStyle = "rgba(214,220,228,0.5)";
  ctx.fillStyle = "rgba(214,220,228,0.62)";
  ctx.lineCap = "round";
  ctx.lineWidth = 0.3 * s;
  const [ox, oz] = at(OLED.winX, 0);
  ctx.beginPath();
  ctx.roundRect(ox - 15 * s, oz - 6.5 * s, 30 * s, 13 * s, 1.8 * s);
  ctx.stroke();
  const [cx, cz] = at(-CASE.W / 2 + 4, CASE.D / 2 - 4.5);
  ctx.font = `700 ${2.4 * s}px ui-monospace, Menlo, monospace`;
  ctx.fillText("RAGNAROK", cx, cz);
  ctx.font = `400 ${1.4 * s}px ui-monospace, Menlo, monospace`;
  ctx.fillText("NUIT DE L'INFO 2026", cx, cz - 3.4 * s);
}

/** Sound grille over the buzzer: small round holes on a hex grid, drawn bevel-wider like the other lid holes. */
function grilleHoles(b: number): Path[] {
  const out: Path[] = [], step = 2.8;
  for (let row = -2; row <= 2; row++) {
    for (let col = -3; col <= 3; col++) {
      const x = col * step + (row % 2 ? step / 2 : 0), z = row * step * 0.866;
      if (Math.hypot(x, z) > 5.2) continue;
      out.push(new Path().absarc(BUZZER.x + x, -(BUZZER.z + z), 0.5 + b, 0, Math.PI * 2, false));
    }
  }
  return out;
}

export interface LidParts {
  readonly group: Group;
  /** The printed layer, faded with the case in « Voir dedans ». */
  readonly decal: Mesh;
}

export function buildLid(mat: Material): LidParts {
  const { W, D, R, LID, BEVEL: b, TOP } = CASE, group = new Group();
  const s = traceRoundedRect(new Shape(), { cx: 0, cy: 0, w: W - 2 * b, h: D - 2 * b, r: R - b });
  // Holes are drawn bevel-wider because the extrusion bevel closes them in by that amount.
  s.holes.push(traceRoundedRect(new Path(), { cx: OLED.winX, cy: 0, w: 26 + 2 * b, h: 9 + 2 * b, r: 1 + b }));
  s.holes.push(new Path().absarc(KNOB.x, -KNOB.z, ENC.bushR + 0.2 + b, 0, Math.PI * 2, false));
  s.holes.push(...grilleHoles(b));
  const lid = new Mesh(extrudeUp(s, LID - 2 * b, b), mat);
  lid.position.y = TOP;
  const decal = decalPlane([W - 3, D - 3], TOP + LID, drawLidArt);
  group.add(lid, decal);
  return { group, decal };
}
