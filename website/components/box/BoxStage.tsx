"use client";
// The 3D stage of « La boîte ». Until the section is within one screen of the viewport it shows the angled
// render as a poster; then it loads the R3F canvas (client-only) and crossfades to it after the first frame.
// Without WebGL (or if the canvas fails) it shows the front photo with the live screen and a working knob.
// Keyboard: the stage itself is focusable; ← → turn the knob, Entrée presses it.
import { Component, useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import { BoxFront } from "@/components/ui/BoxFront";
import { CornerMarks } from "@/components/ui/Technical";
import { drawLiveBox, LIVE_BOX_KNOB_LABEL } from "@/components/ui/LiveBox";
import { boxSpeech } from "@/lib/demo/box";
import { pressKnob, turnKnob, useDemo } from "@/lib/demo/useDemo";
import { useReducedMotionSafe } from "@/lib/hooks/useReducedMotionSafe";
import { detectLowPower } from "@/lib/hooks/useLowPower";
import { STAGE } from "@/components/box/copy";

const BoxCanvas = dynamic(() => import("@/components/box/BoxCanvas"), { ssr: false });

type Phase = "waiting" | "3d" | "photo";

/**
 * Whether this browser can create a WebGL context. Fails CLOSED (false): the photo fallback has the same
 * live screen and knob, so a wrong "no" costs only the 3D, while a wrong "yes" would leave a blank stage.
 */
function hasWebGL(): boolean {
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2") ?? canvas.getContext("webgl");
    gl?.getExtension("WEBGL_lose_context")?.loseContext();   // free the probe context right away
    return gl !== null;
  } catch {
    return false;
  }
}

/** Fails OPEN to the photo: a WebGL error inside the canvas must never take the section down with it. */
class CanvasBoundary extends Component<{ readonly onError: () => void; readonly children: ReactNode }, { hasError: boolean }> {
  state = { hasError: false };

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  componentDidCatch(error: unknown): void {
    console.warn("La boîte 3D n'a pas pu s'afficher, retour à la photo.", error);
    this.props.onError();
  }

  render(): ReactNode {
    return this.state.hasError ? null : this.props.children;
  }
}

export interface BoxStageProps {
  readonly isGhost: boolean;
  readonly isExploded: boolean;
  /** Nobody has touched the 3D yet: the camera may sway. */
  readonly canDrift: boolean;
  readonly onInteract: () => void;
  /** Tells the side panel whether the 3D toggles mean anything (false once we fall back to the photo). */
  readonly on3dChange: (is3d: boolean) => void;
}

/** Mounts the canvas when the stage comes within one screen; tracks whether it is on screen. */
function useStagePhase(on3dChange: (is3d: boolean) => void) {
  const ref = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<Phase>("waiting");
  const [isInView, setIsInView] = useState(false);
  const notify = useRef(on3dChange);
  useEffect(() => {
    notify.current = on3dChange;
  });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const near = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) return;
      near.disconnect();
      // Software WebGL still "has WebGL" but takes seconds per frame, which left the stage blank: light → photo.
      const canRender = hasWebGL() && !detectLowPower();
      setPhase(canRender ? "3d" : "photo");
      if (!canRender) notify.current(false);
    }, { rootMargin: "100% 0px" });
    const visible = new IntersectionObserver(([entry]) => setIsInView(entry?.isIntersecting ?? false), { rootMargin: "120px 0px" });
    near.observe(el);
    visible.observe(el);
    return () => {
      near.disconnect();
      visible.disconnect();
    };
  }, []);
  const fallBack = (): void => {
    setPhase("photo");
    notify.current(false);
  };
  return { ref, phase, isInView, fallBack };
}

interface StageContentProps extends Omit<BoxStageProps, "on3dChange"> {
  readonly phase: Phase;
  readonly isInView: boolean;
  readonly isReady: boolean;
  readonly speechId: string;
  readonly onReady: () => void;
  readonly onFail: () => void;
}

/** What fills the stage: the canvas over its poster, or the front photo with the live screen and knob. */
function StageContent({ phase, isInView, isReady, speechId, onReady, onFail, canDrift, ...view }: StageContentProps) {
  const isReduced = useReducedMotionSafe();
  const { box } = useDemo();
  if (phase === "photo") {
    return (
      <div className="absolute inset-0 flex items-center justify-center px-[9%]">
        <BoxFront
          draw={drawLiveBox}
          knobSteps={box.steps}
          pressedAt={box.pressedAt}
          alt={STAGE.photoAlt}
          sizes="(min-width: 1024px) 50vw, 86vw"
          knob={{ onTurn: turnKnob, onPress: pressKnob, label: LIVE_BOX_KNOB_LABEL, describedBy: speechId }}
          className="w-full"
        />
      </div>
    );
  }
  return (
    <>
      {phase === "3d" ? (
        <CanvasBoundary onError={onFail}>
          <div className="absolute inset-0">
            <BoxCanvas {...view} isReduced={isReduced} isActive={isInView} isDrifting={canDrift && !isReduced} onReady={onReady} />
          </div>
        </CanvasBoundary>
      ) : null}
      <Image
        src="/images/ragnarok-box-angled.png"
        width={1200}
        height={948}
        alt={STAGE.posterAlt}
        aria-hidden={isReady}
        sizes="(min-width: 1024px) 55vw, 92vw"
        className={`pointer-events-none absolute inset-0 m-auto h-[86%] w-auto object-contain transition-opacity duration-[400ms] ease-relay ${isReady ? "opacity-0" : "opacity-100"}`}
      />
    </>
  );
}

export function BoxStage({ on3dChange, ...props }: BoxStageProps) {
  const { ref, phase, isInView, fallBack } = useStagePhase(on3dChange);
  const [isReady, setIsReady] = useState(false);
  const state = useDemo();
  const speechId = useId();

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>): void => {
    // Keys typed on a control inside the stage (the photo's knob button) belong to that control.
    if (e.target !== e.currentTarget) return;
    if (e.key === "ArrowLeft" || e.key === "ArrowDown") turnKnob(-1);
    else if (e.key === "ArrowRight" || e.key === "ArrowUp") turnKnob(1);
    else if (e.key === "Enter" || e.key === " ") {
      if (!e.repeat) pressKnob();
    } else return;
    e.preventDefault();
    props.onInteract();
  };

  return (
    <div>
      <div
        ref={ref}
        role="group"
        tabIndex={0}
        aria-label={STAGE.label}
        aria-describedby={speechId}
        onKeyDown={onKeyDown}
        onPointerDown={props.onInteract}
        className="relative isolate aspect-[4/3] w-full overflow-hidden rounded-panel border border-rule bg-[radial-gradient(ellipse_at_50%_46%,#121215_0%,#0b0b0d_45%,#050506_80%)]"
      >
        <div aria-hidden="true" className="dot-grid pointer-events-none absolute inset-0 opacity-70 [mask-image:radial-gradient(ellipse_at_center,#000_20%,transparent_72%)]" />
        <StageContent {...props} phase={phase} isInView={isInView} isReady={isReady} speechId={speechId} onReady={() => setIsReady(true)} onFail={fallBack} />
        <StageChrome phase={phase} isReady={isReady} />
        <p id={speechId} className="sr-only" aria-live="off">{boxSpeech(state)}</p>
      </div>
      {phase === "photo" ? <p className="mt-3 font-mono text-data text-ink-2">{STAGE.noWebgl}</p> : null}
    </div>
  );
}

/** Corner marks, the technical labels and the live chip printed on the stage. Decorative. */
function StageChrome({ phase, isReady }: { readonly phase: Phase; readonly isReady: boolean }) {
  return (
    <>
      <CornerMarks className="text-ink-3 [&>span]:m-3" />
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-5 top-5 flex items-start justify-between gap-4">
        <span className="label-mono">{phase === "photo" ? "PHOTO · LABO B" : "VUE 3D · LABO B"}</span>
        <span className="flex items-center gap-2 font-mono text-label uppercase tracking-[0.14em] text-oled">
          <span className="size-1.5 rounded-full bg-oled animate-breathe" />
          En direct
        </span>
      </div>
      {phase === "3d" && isReady ? (
        <p aria-hidden="true" className="label-mono pointer-events-none absolute inset-x-5 bottom-5 hidden text-right sm:block">{STAGE.dragHint}</p>
      ) : null}
      {phase === "3d" && !isReady ? (
        <p aria-hidden="true" className="label-mono pointer-events-none absolute inset-x-5 bottom-5">{STAGE.loading}</p>
      ) : null}
    </>
  );
}
