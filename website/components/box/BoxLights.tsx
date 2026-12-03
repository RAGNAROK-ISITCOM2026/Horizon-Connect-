"use client";
// Light for a matte black object on a dark page: a cool key grazing from the left (it picks out the bevels and
// the knurled knob), a faint cyan rim, and a studio environment made only of Lightformers, rendered once.
// No drei Environment preset: presets download HDR files from a CDN at runtime.
import { ContactShadows, Environment, Lightformer } from "@react-three/drei";

export function BoxLights() {
  return (
    <>
      <directionalLight color="#cfe6ff" intensity={1.2} position={[-150, 40, 70]} />
      <directionalLight color="#9ccfff" intensity={0.6} position={[120, 90, -80]} />
      <Environment resolution={256} frames={1}>
        {/* A long soft strip above the front: one clean highlight along the lid's bevel. */}
        <Lightformer form="rect" color="#ffffff" intensity={2.4} position={[0, 70, 150]} scale={[180, 14, 1]} />
        {/* A thin vertical strip on the left, like a glyph light, mirrored in the knob and the side wall. */}
        <Lightformer form="rect" color="#cfe6ff" intensity={3} position={[-170, 0, 60]} scale={[6, 140, 1]} />
        {/* A dim ring behind on the right, so the right-hand edges do not vanish into the page. */}
        <Lightformer form="ring" color="#9ccfff" intensity={1} position={[150, 50, -60]} scale={50} />
      </Environment>
      {/* The box hangs on a wall (world z = 0): its soft contact shadow lies in that plane, rendered once.
          drei's default (rotation x = π/2) is a floor looking up; x = π turns it to a wall looking at +z. */}
      <ContactShadows
        frames={1}
        position={[0, 0, -0.2]}
        rotation={[Math.PI, 0, 0]}
        scale={[150, 120]}
        far={40}
        blur={2.4}
        opacity={0.7}
        resolution={512}
        color="#000000"
      />
    </>
  );
}
