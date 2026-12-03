// Materials of the box model (from controller-3d-front.html), with the site's colour rule applied:
// the case is matte black, the only light-emitting parts are the OLED and the ESP32's two LEDs, all OLED cyan.
import { Color, MeshStandardMaterial, type ColorRepresentation } from "three";

const std = (color: ColorRepresentation, roughness: number, metalness = 0): MeshStandardMaterial =>
  new MeshStandardMaterial({ color, roughness, metalness });

export const OLED_CYAN = new Color("#8fd8ff");

export interface BoxMaterials {
  readonly case: MeshStandardMaterial;
  readonly pcbBlack: MeshStandardMaterial;
  readonly pcbBlue: MeshStandardMaterial;
  readonly pcbDark: MeshStandardMaterial;
  readonly metal: MeshStandardMaterial;
  readonly gold: MeshStandardMaterial;
  readonly plastic: MeshStandardMaterial;
  readonly glass: MeshStandardMaterial;
  readonly knob: MeshStandardMaterial;
  readonly pointer: MeshStandardMaterial;
  readonly chip: MeshStandardMaterial;
  readonly amber: MeshStandardMaterial;
  readonly ink: MeshStandardMaterial;
  /** The ESP32 GPIO LED: cyan while a Labo B PC is on. */
  readonly led: MeshStandardMaterial;
  /** The DevKit's always-on power LED: cyan like everything that is on (red is reserved for actions). */
  readonly ledPower: MeshStandardMaterial;
}

export function createMaterials(): BoxMaterials {
  const m: BoxMaterials = {
    case: std("#0d0d0f", 0.85),
    pcbBlack: std(0x16181b, 0.55),
    pcbBlue: std(0x1f3f8f, 0.5),
    pcbDark: std(0x1a1d22, 0.5),
    metal: std(0xc9ced6, 0.32, 1),
    gold: std(0xd4a64a, 0.3, 1),
    plastic: std(0x0e0f11, 0.6),
    glass: std(0x050607, 0.08, 0.3),
    knob: std(0x080809, 0.6),
    pointer: std(0x9aa0a8, 0.4),
    chip: std(0x1b1b1e, 0.45),
    amber: std(0xc8862a, 0.5),
    ink: std(0x08090a, 0.6),
    led: new MeshStandardMaterial({ color: 0x222222, emissive: 0x000000, emissiveIntensity: 2.5, roughness: 0.3 }),
    ledPower: new MeshStandardMaterial({ color: 0x222222, emissive: OLED_CYAN, emissiveIntensity: 1.2, roughness: 0.3 }),
  };
  // A strong environment reflection would turn the black case and knob grey-blue; keep only the light strips'
  // highlights on the bevels.
  m.case.envMapIntensity = 0.45;
  m.knob.envMapIntensity = 0.45;
  return m;
}
