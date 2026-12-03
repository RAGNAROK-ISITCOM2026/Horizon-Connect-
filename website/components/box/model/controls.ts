// The parts you touch or hear: EC11 encoder on its KY-040 board, the mushroom knob, the panel nut and the
// buzzer. Ported from controller-3d-front.html. The knob and shaft hang from pivots that BoxRig rotates.
import { Group, LatheGeometry, Mesh, Path, Shape, Vector2 } from "three";
import { BUZZER, CASE, ENC, HDR, KNOB, PIN, PITCH } from "@/components/box/model/dims";
import type { BoxMaterials } from "@/components/box/model/materials";
import { cylinder, decalPlane, extrudeUp, linePositions, pinMesh, slab, wrap, type DecalFrame } from "@/components/box/model/helpers";

function drawKySilk(ctx: CanvasRenderingContext2D, { s, w, d }: DecalFrame): void {
  const at = (x: number, z: number): [number, number] => [(x + w / 2) * s, (z + d / 2) * s];
  ctx.fillStyle = "rgba(236,238,240,0.9)";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `600 ${1.1 * s}px ui-monospace, Menlo, monospace`;
  const xs = linePositions(5, "x");
  ["CLK", "DT", "SW", "+", "GND"].forEach((t, i) => ctx.fillText(t, ...at(xs[i][0], 11.6)));
  ctx.font = `700 ${2 * s}px ui-monospace, Menlo, monospace`;
  ctx.fillText("KY-040", ...at(0, -12.5));
}

/** Right-angle header lying on the KY-040, pins pointing toward the front wall. */
function headerSide(count: number, pcbT: number, m: BoxMaterials): Group {
  const g = new Group(), zEdge = ENC.pcb[2] / 2, len = 7.6;
  g.add(slab([count * PITCH, HDR.body, PITCH], m.plastic, [0, pcbT, zEdge - PITCH / 2 - 0.3]));
  const y = pcbT + HDR.body / 2;
  g.add(pinMesh(linePositions(count, "x").map(([x]) => [x, y, zEdge - 3 + len / 2] as const), [PIN, PIN, len], m.gold));
  return g;
}

/** 6 mm shaft with its D flat; it ends inside the knob. */
function dShaft(m: BoxMaterials): Mesh {
  const s = new Shape();
  s.absarc(0, 0, 3, (Math.PI * 5) / 6, Math.PI * 2 + Math.PI / 6, false);
  s.closePath();
  const mesh = new Mesh(extrudeUp(s, KNOB.top - KNOB.base), m.metal);
  mesh.position.y = KNOB.base - 2;
  return mesh;
}

/** Places a panel-frame assembly under the lid at the knob position, shaft pointing up. */
function panelMount(...children: Array<Group | Mesh>): Group {
  const g = new Group();
  g.rotation.y = -Math.PI / 2;   // the KY-040 long side runs along x, clear of the ESP32
  g.position.set(KNOB.x, CASE.TOP, KNOB.z);
  g.add(...children);
  return wrap(g);
}

export function buildEncoderPart(shaftPivot: Group, m: BoxMaterials): Group {
  const board = new Group(), [bw, bt, bl] = ENC.pcb, ez = ENC.encZ;
  board.add(slab(ENC.pcb, m.pcbBlue, [0, 0, 0]), decalPlane([bw, bl], bt, drawKySilk));
  board.add(slab([12, 2, 12], m.plastic, [0, bt, ez]), slab([12.4, ENC.bodyH - 2, 12.4], m.metal, [0, bt + 2, ez]));
  board.add(cylinder({ r: ENC.bushR, h: ENC.bushH }, m.metal, [0, bt + ENC.bodyH, ez]));
  board.add(headerSide(5, bt, m), slab([2, 0.6, 1.2], m.chip, [-5.5, bt, 9]), slab([2, 0.6, 1.2], m.chip, [5.5, bt, 9]));
  board.position.set(0, -(ENC.bodyH + bt), ENC.boardZ);   // the EC11 face sits on the lid's inner face
  shaftPivot.add(dShaft(m));
  return panelMount(board, shaftPivot);
}

function knurlShape(r: number, depth: number, teeth: number): Shape {
  const s = new Shape();
  for (let i = 0; i <= 2 * teeth; i++) {
    const a = (i / (2 * teeth)) * Math.PI * 2, rr = i % 2 ? r - depth : r;
    if (i === 0) s.moveTo(rr * Math.cos(a), rr * Math.sin(a));
    else s.lineTo(rr * Math.cos(a), rr * Math.sin(a));
  }
  return s;
}

/**
 * Knob outline as (radius, height), revolved round the shaft, listed bottom → top so the lathe normals face
 * outward: neck, concave flare, flat cap underside, cap side, rounded top edge, slight dome.
 */
function knobProfile(): Vector2[] {
  const { cap, neck, capY, h, fillet: f } = KNOB, flareR = 2;
  const pts: Array<[number, number]> = [[0, 0], [neck - 0.3, 0], [neck, 0.3], [neck, capY - 1.4]];
  for (let i = 1; i <= 10; i++) {
    const a = (i / 10) * (Math.PI / 2);
    pts.push([neck + flareR - flareR * Math.cos(a), capY - 1.4 + 1.4 * Math.sin(a)]);
  }
  pts.push([cap - 0.3, capY], [cap, capY + 0.3], [cap, h - 0.3 - f]);
  for (let i = 1; i <= 12; i++) {
    const a = (i / 12) * (Math.PI / 2);
    pts.push([cap - f + f * Math.cos(a), h - 0.3 - f + f * Math.sin(a)]);
  }
  pts.push([0, h]);
  return pts.map(([x, y]) => new Vector2(x, y));
}

export function buildKnobPart(knobPivot: Group, m: BoxMaterials): Group {
  const { cap, capY, h, base: b } = KNOB;
  const body = new Mesh(new LatheGeometry(knobProfile(), 96), m.knob);
  body.position.y = b;
  // Fine grip band round the cap rim, 0.15 mm proud of the smooth side.
  const band = knurlShape(cap + 0.15, 0.2, 110);
  band.holes.push(new Path().absarc(0, 0, cap - 0.4, 0, Math.PI * 2, true));
  const grip = new Mesh(extrudeUp(band, h - capY - 2.6), m.knob);
  grip.position.y = b + capY + 0.6;
  const dotR = cap * 0.6;   // indicator dot on the domed top: shows the knob really turns
  knobPivot.add(body, grip, cylinder({ r: 0.7, h: 0.16, seg: 24 }, m.pointer, [0, b + h - 0.18, dotR]));
  return panelMount(knobPivot);
}

function ringShape(outer: number, inner: number): Shape {
  const s = new Shape().absarc(0, 0, outer, 0, Math.PI * 2, false);
  s.holes.push(new Path().absarc(0, 0, inner, 0, Math.PI * 2, true));
  return s;
}

/** Active buzzer, sound hole against the grille, held by a printed ring. */
export function buildBuzzerPart(m: BoxMaterials): Group {
  const g = new Group(), { r, h, x, z } = BUZZER, top = CASE.TOP;
  const holder = new Mesh(extrudeUp(ringShape(r + 1, r + 0.1), 3.5), m.case);
  holder.position.set(x, top - 3.5, z);
  g.add(holder, cylinder({ r, h, seg: 48 }, m.plastic, [x, top - h, z]));
  g.add(cylinder({ r: r - 0.6, h: 0.3, seg: 48 }, m.chip, [x, top - h - 0.3, z]));   // sealed underside
  for (const dx of [-3.8, 3.8]) g.add(slab([0.5, 5, 0.5], m.metal, [x + dx, top - h - 5.3, z]));
  return g;
}

export function buildNutPart(m: BoxMaterials): Group {
  const y = CASE.LID;   // top face of the lid, in the panel frame
  return panelMount(
    cylinder({ r: 5.2, h: 0.5 }, m.plastic, [0, y, 0]),
    cylinder({ r: 5.4, h: 2, seg: 6 }, m.plastic, [0, y + 0.5, 0]),
    cylinder({ r: 3.6, h: 0.05 }, m.ink, [0, y + 2.5, 0]),
  );
}
