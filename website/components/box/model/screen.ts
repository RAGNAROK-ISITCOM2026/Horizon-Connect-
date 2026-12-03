// The OLED in 3D: the same 128×32 PixelBuffer as the 2D screens, drawn by drawLiveBox (so the 3D box shows
// exactly what the store says) and painted into a CanvasTexture used as the screen's emissive map.
import { CanvasTexture, LinearFilter, MeshStandardMaterial, NearestFilter, SRGBColorSpace } from "three";
import { PixelBuffer, paintIfChanged } from "@/lib/oled/buffer";
import { drawLiveBox } from "@/components/ui/LiveBox";
import { OLED_CYAN } from "@/components/box/model/materials";

const W = 128;
const H = 32;

export class OledTexture {
  readonly material: MeshStandardMaterial;
  private readonly texture: CanvasTexture;
  private readonly ctx: CanvasRenderingContext2D | null;
  private readonly buffer = new PixelBuffer(W, H);
  /** Copy of what the canvas shows; 2 = nothing painted yet, so the first paint always happens. */
  private readonly shown = new Uint8Array(W * H).fill(2);

  constructor() {
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    this.ctx = canvas.getContext("2d");
    this.texture = new CanvasTexture(canvas);
    this.texture.colorSpace = SRGBColorSpace;
    // One texel per OLED pixel: crisp when magnified; linear (without mipmaps) when smaller than the screen,
    // because nearest minification would drop the 1px strokes of the 5×7 font.
    this.texture.magFilter = NearestFilter;
    this.texture.minFilter = LinearFilter;
    this.texture.generateMipmaps = false;
    // Lit pixels are white in the map and tinted by the emissive colour, so the cyan stays one value
    // (#8fd8ff, the maintainer's OLED colour) whatever the canvas holds.
    this.material = new MeshStandardMaterial({
      color: 0x000000,
      roughness: 0.25,
      metalness: 0,
      emissive: OLED_CYAN,
      emissiveMap: this.texture,
      emissiveIntensity: 1.6,
    });
  }

  /** Redraws the screen for this instant; returns true when the pixels changed (the scene must re-render). */
  paint(now: number, clock: number): boolean {
    if (!this.ctx) return false;
    this.buffer.clear();
    drawLiveBox(this.buffer, now, clock);
    const hasChanged = paintIfChanged(this.ctx, this.buffer, this.shown, { scale: 1, lit: "#ffffff", dark: "#000000", hasGrid: false });
    if (hasChanged) this.texture.needsUpdate = true;
    return hasChanged;
  }

  dispose(): void {
    this.texture.dispose();
    this.material.dispose();
  }
}
