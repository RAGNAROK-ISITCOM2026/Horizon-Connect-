// The ESP32 DevKit (WROOM-32, USB-C) and the 0.91" OLED module. Ported from controller-3d-front.html.
import {
  ExtrudeGeometry, Group, Mesh, MeshStandardMaterial, PlaneGeometry, Shape, ShapeGeometry, type Material,
} from "three";
import { ESP, OLED, USB } from "@/components/box/model/dims";
import type { BoxMaterials } from "@/components/box/model/materials";
import {
  canvasTexture, decalPlane, headerDown, linePositions, slab, traceRoundedRect, type DecalFrame, type Vec3,
} from "@/components/box/model/helpers";

function drawEspSilk(ctx: CanvasRenderingContext2D, { s, w, d }: DecalFrame): void {
  const at = (x: number, z: number): [number, number] => [(x + w / 2) * s, (z + d / 2) * s];
  ctx.fillStyle = "#c9a54a";
  for (const z of [-ESP.rowZ, ESP.rowZ]) {
    for (const [x] of linePositions(ESP.pins, "x")) {
      const [px, py] = at(x, z);
      ctx.beginPath();
      ctx.arc(px, py, 0.8 * s, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = "rgba(236,238,240,0.92)";
  ctx.font = `600 ${1.2 * s}px ui-monospace, Menlo, monospace`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("ESP32 DEVKIT", ...at(-8, 10));
}

function drawShieldLabel(ctx: CanvasRenderingContext2D): void {
  const { width: w, height: h } = ctx.canvas;
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, "#d3d7dd");
  grad.addColorStop(1, "#aeb3ba");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = "#4a4f57";
  ctx.textAlign = "center";
  ctx.font = "700 32px ui-monospace, Menlo, monospace";
  ctx.fillText("ESP32-WROOM-32", w / 2, h * 0.44);
  ctx.font = "500 21px ui-monospace, Menlo, monospace";
  ctx.fillText("Wi-Fi · Bluetooth LE", w / 2, h * 0.62);
}

function drawAntennaTrace(ctx: CanvasRenderingContext2D): void {
  const { width: w, height: h } = ctx.canvas;
  ctx.fillStyle = "#16191e";
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = "#c9a54a";
  ctx.lineWidth = 9;
  ctx.lineJoin = "round";
  let x = 20;
  ctx.beginPath();
  ctx.moveTo(x, 20);
  for (let y = 20; y + 36 <= h - 20; y += 36) {
    x = x === 20 ? w - 20 : 20;
    ctx.lineTo(x, y);
    ctx.lineTo(x, y + 36);
  }
  ctx.stroke();
}

function buildWroom(m: BoxMaterials): Group {
  const g = new Group(), L = 25.5, x0 = ESP.L / 2 - L, top = ESP.T + 0.8;
  g.add(slab([L, 0.8, 18], m.pcbDark, [x0 + L / 2, ESP.T, 0]));
  const label = new MeshStandardMaterial({ map: canvasTexture(352, 332, drawShieldLabel), roughness: 0.35, metalness: 1 });
  g.add(slab([17.6, 2.3, 16.6], [m.metal, m.metal, label, m.metal, m.metal, m.metal], [x0 + 0.6 + 8.8, top, 0]));
  const antenna = new Mesh(
    new PlaneGeometry(6.4, 17).rotateX(-Math.PI / 2),
    new MeshStandardMaterial({ map: canvasTexture(128, 340, drawAntennaTrace), roughness: 0.5 }),
  );
  antenna.position.set(x0 + 18.9 + 3.2, top + 0.01, 0);
  g.add(antenna);
  return g;
}

function usbC(front: Vec3, m: BoxMaterials): Group {
  const g = new Group();
  const outline = (w: number, h: number): Shape => traceRoundedRect(new Shape(), { cx: 0, cy: 0, w, h, r: h / 2 });
  const shell = new ExtrudeGeometry(outline(USB.w, USB.h), { depth: USB.len, bevelEnabled: false, curveSegments: 12 });
  shell.rotateY(Math.PI / 2);   // the opening faces -x (the case wall)
  const mouth = new Mesh(new ShapeGeometry(outline(USB.w - 0.9, USB.h - 0.9), 12).rotateY(-Math.PI / 2), m.ink);
  mouth.position.x = -0.02;
  g.add(new Mesh(shell, m.metal), mouth);
  g.position.set(front[0], front[1] + USB.h / 2, front[2]);
  return g;
}

/** EN / BOOT buttons either side of the USB-C, regulator, USB-UART chip, power and GPIO LEDs. */
function espSmallParts(m: BoxMaterials): Mesh[] {
  const T = ESP.T, out: Mesh[] = [];
  for (const z of [-9, 9]) out.push(slab([4, 1.5, 3.4], m.metal, [-22, T, z]), slab([1.8, 0.7, 1.6], m.plastic, [-22, T + 1.5, z]));
  out.push(slab([6.5, 1.6, 3.5], m.chip, [-13, T, -8]), slab([5, 0.9, 5], m.chip, [-6, T, 4]));
  out.push(slab([1.6, 0.6, 0.8], m.ledPower, [-18, T, -5.5]), slab([1.6, 0.6, 0.8], m.led, [-18, T, 5.5]));
  const resistors: ReadonlyArray<readonly [number, number]> = [[-14, 1], [-12, -3], [-3, -3], [-2, -8], [-9, 8]];
  for (const [x, z] of resistors) out.push(slab([1.6, 0.5, 0.8], m.amber, [x, T, z]));
  return out;
}

export function buildEsp32(m: BoxMaterials): Group {
  const g = new Group();
  g.add(slab([ESP.L, ESP.T, ESP.W], m.pcbBlack, [0, 0, 0]), decalPlane([ESP.L, ESP.W], ESP.T, drawEspSilk));
  g.add(buildWroom(m), ...espSmallParts(m), usbC([-ESP.L / 2 - 1, ESP.T, 0], m));
  for (const z of [-ESP.rowZ, ESP.rowZ]) g.add(headerDown(ESP.pins, [0, 0, z], "x", ESP.T, m));
  g.position.set(ESP.x, ESP.y, 0);
  return g;
}

/** The OLED module; `screen` is the lit 128×32 area (its material is fed by the live screen texture). */
export function buildOled(m: BoxMaterials, screenMaterial: Material): Group {
  const g = new Group(), [pcbL, pcbT] = OLED.pcb, [glassL, glassT] = OLED.glass;
  g.add(slab(OLED.pcb, m.pcbBlue, [0, 0, 0]), slab(OLED.glass, m.glass, [OLED.glassX, pcbT, 0]));
  g.add(slab([1.2, 0.25, 8], m.amber, [OLED.glassX + glassL / 2 + 0.6, pcbT, 0]));   // flex cable
  const screen = new Mesh(new PlaneGeometry(OLED.active[0], OLED.active[1]).rotateX(-Math.PI / 2), screenMaterial);
  screen.position.set(OLED.glassX, pcbT + glassT + 0.01, 0);
  g.add(screen, headerDown(4, [-pcbL / 2 + 1.5, 0, 0], "z", pcbT, m));
  g.position.set(OLED.x, OLED.y, 0);
  return g;
}
