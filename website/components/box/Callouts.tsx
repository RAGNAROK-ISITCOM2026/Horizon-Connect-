"use client";
// "See inside" callouts on the 3D box: a 1px ink-3 hairline drawn from a 3px dot on the part, then a Space Mono
// label. Each one is portalled into its part's group, so it follows the part when the view explodes.
// Decorative for screen readers (aria-hidden): the same text is in the DOM list under the stage.
import { Fragment, type ReactNode } from "react";
import { createPortal } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import { motion } from "motion/react";
import { EASE_RELAY } from "@/lib/motion";
import type { BoxRig } from "@/components/box/model/BoxRig";
import type { PartKey } from "@/components/box/model/dims";
import type { Vec3 } from "@/components/box/model/helpers";
import { EXPLODED_PARTS, INSIDE_CALLOUTS } from "@/components/box/copy";

type Side = "left" | "right";

/** Where each callout touches its part (case coordinates, mm) and which side its label goes. */
const ANCHORS: Readonly<Record<PartKey, { readonly at: Vec3; readonly side: Side }>> = {
  base: { at: [-35, 6, 18], side: "left" },
  esp: { at: [-22, 14.1, -8], side: "left" },
  oled: { at: [-18, 30.2, 2], side: "left" },
  lid: { at: [-30, 32, 16], side: "left" },
  enc: { at: [26, 24, -6], side: "right" },
  buzzer: { at: [30, 26, 17], side: "right" },
  nut: { at: [24.4, 34, 0], side: "right" },
  knob: { at: [29.5, 39, 0], side: "right" },
};

/** Keeps labels under the fixed nav and the page's overlays. */
const Z_RANGE: [number, number] = [4, 0];

interface TagProps {
  readonly side: Side;
  readonly order: number;
  readonly isReduced: boolean;
  readonly children: ReactNode;
}

function Tag({ side, order, isReduced, children }: TagProps) {
  const delay = order * 0.08;
  const line = (
    <motion.span
      className={`block h-px w-10 shrink-0 bg-ink-3 md:w-14 ${side === "left" ? "origin-right" : "origin-left"}`}
      initial={isReduced ? false : { scaleX: 0 }}
      animate={{ scaleX: 1 }}
      transition={{ duration: 0.5, delay, ease: EASE_RELAY }}
    />
  );
  const label = (
    <motion.span
      className={`label-mono block max-w-[13rem] rounded-chip bg-night-0/80 px-1.5 py-1 text-ink-2 ${side === "left" ? "text-right" : "text-left"}`}
      initial={isReduced ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.2, delay: delay + 0.35 }}
    >
      {children}
    </motion.span>
  );
  const dot = <span className="block size-[3px] shrink-0 rounded-full bg-ink" />;
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none flex w-max -translate-y-1/2 items-center ${side === "left" ? "-translate-x-full" : ""}`}
    >
      {side === "left" ? <>{label}{line}{dot}</> : <>{dot}{line}{label}</>}
    </div>
  );
}

export interface CalloutsProps {
  readonly rig: BoxRig;
  readonly mode: "inside" | "exploded" | null;
  readonly isReduced: boolean;
}

export function Callouts({ rig, mode, isReduced }: CalloutsProps) {
  if (mode === "exploded") {
    return EXPLODED_PARTS.map((p, i) => (
      <Fragment key={p.part}>
        {createPortal(
          <Html position={[...ANCHORS[p.part].at]} zIndexRange={Z_RANGE} pointerEvents="none">
            <Tag side={ANCHORS[p.part].side} order={i} isReduced={isReduced}>
              <span className="font-bold text-ink">{p.index}</span>
              <span className="hidden md:inline">{` ${p.short}`}</span>
            </Tag>
          </Html>,
          rig.parts[p.part],
        )}
      </Fragment>
    ));
  }
  if (mode === "inside") {
    return INSIDE_CALLOUTS.map((c, i) => (
      <Fragment key={c.part}>
        {createPortal(
          <Html position={[...ANCHORS[c.part].at]} zIndexRange={Z_RANGE} pointerEvents="none">
            <Tag side={ANCHORS[c.part].side} order={i} isReduced={isReduced}>
              <span className="md:hidden">{c.short}</span>
              <span className="hidden md:inline">{c.text}</span>
            </Tag>
          </Html>,
          rig.parts[c.part],
        )}
      </Fragment>
    ));
  }
  return null;
}
