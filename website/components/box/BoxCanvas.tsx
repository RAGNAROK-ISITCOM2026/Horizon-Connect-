"use client";
// The R3F canvas for the 3D box. Loaded only in the browser, and only when the section is near the viewport
// (BoxStage imports it with next/dynamic, ssr: false), so three.js never weighs on the first page load.
import { Canvas } from "@react-three/fiber";
import { NeutralToneMapping } from "three";
import { BoxLights } from "@/components/box/BoxLights";
import { BoxScene, type BoxSceneProps } from "@/components/box/BoxScene";

/** Three-quarter view, from the prototype's home position. */
const CAMERA = { fov: 35, near: 1, far: 2000, position: [50, 20, 160] as [number, number, number] };
// Neutral tone mapping keeps the OLED's cyan close to #8fd8ff; ACES (R3F's default) shifts and dulls it.
// Given as a renderer prop (not set in onCreated) because R3F re-applies its default on reconfiguration.
const GL = { antialias: true, alpha: true, powerPreference: "default", toneMapping: NeutralToneMapping } as const;

export default function BoxCanvas(props: BoxSceneProps) {
  return (
    <Canvas
      frameloop="demand"
      dpr={[1, 1.75]}
      camera={CAMERA}
      gl={GL}
    >
      <BoxLights />
      <BoxScene {...props} />
    </Canvas>
  );
}
