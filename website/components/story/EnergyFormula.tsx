"use client";
// « Comment on estime l'énergie »: ≈ 60 W × 9 h = ≈ 0,54 kWh in Doto, operators in Space Mono, a mono label
// under each term. Under « 9 h », nine hour capsules (22 h → 7 h) light up one by one when the formula enters
// the view (9 × 70ms; all lit at once with reduced motion). Screen readers get one plain sentence instead of
// the visual layout, which would otherwise be read as scattered fragments.
import { useRef, type ReactNode } from "react";
import { motion, useInView } from "motion/react";
import { NBSP } from "@/lib/copy";
import { Approx, DotMatrixText } from "@/components/ui/DotMatrixText";
import { DURATION, EASE_FILAMENT } from "@/lib/motion";
import { HOURS_UNTIL_MORNING } from "@/lib/demo/rooms";
import { useReducedMotionSafe } from "@/lib/hooks/useReducedMotionSafe";

const HOUR_STAGGER_S = 0.07;

const SPOKEN = `Environ 60${NBSP}W, un PC fixe au repos en général, multipliés par 9${NBSP}h, de 22${NBSP}h à 7${NBSP}h, donnent environ 0,54${NBSP}kWh par PC oublié, par nuit.`;

export function EnergyFormula() {
  return (
    <div>
      <p className="sr-only">{SPOKEN}</p>
      <div aria-hidden="true" className="flex flex-wrap items-start gap-x-3 gap-y-10 sm:gap-x-5 md:gap-x-9">
        <Term label="un PC fixe au repos, en général">
          <Approx />
          {`60${NBSP}W`}
        </Term>
        {/* Each operator travels with the term after it, so a wrapped line on a phone starts with "×" or "=". */}
        <OperatorGroup operator="×">
          <Term label={`de 22${NBSP}h à 7${NBSP}h`} below={<HourCapsules />}>
            {`9${NBSP}h`}
          </Term>
        </OperatorGroup>
        <OperatorGroup operator="=">
          <Term label="par PC oublié, par nuit">
            <Approx />
            {`0,54${NBSP}kWh`}
          </Term>
        </OperatorGroup>
      </div>
    </div>
  );
}

interface TermProps {
  readonly children: ReactNode;
  readonly label: string;
  readonly below?: ReactNode;
}

function Term({ children, label, below }: TermProps) {
  return (
    <div className="flex flex-col">
      <DotMatrixText size="figure" className="whitespace-nowrap text-ink">
        {children}
      </DotMatrixText>
      {below}
      <span className="label-mono mt-3 max-w-[20ch]">{label}</span>
    </div>
  );
}

function OperatorGroup({ operator, children }: { readonly operator: "×" | "="; readonly children: ReactNode }) {
  return (
    // flex-wrap: at 360px "= ≈0,54 kWh" is close to the full width; if a font metric pushes it over, the
    // operator drops onto its own line instead of overflowing.
    <div className="flex flex-wrap items-start gap-x-3 sm:gap-x-5 md:gap-x-9">
      <span className="pt-[0.1em] font-mono text-[clamp(2rem,5vw,3.5rem)] leading-none text-ink-3">{operator}</span>
      {children}
    </div>
  );
}

/** One capsule per hour the forgotten PC stays on: they are ON, so they light cyan. */
function HourCapsules() {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true, amount: 1 });
  const isReduced = useReducedMotionSafe();
  return (
    <div ref={ref} className="mt-4 flex items-center gap-3">
      <span className="label-mono">{`22${NBSP}h`}</span>
      <span className="flex gap-1.5">
        {Array.from({ length: HOURS_UNTIL_MORNING }, (_, i) => (
          <span key={i} className="relative block h-3.5 w-1 rounded-full bg-dot-dim">
            <motion.span
              className="absolute inset-0 rounded-full bg-oled shadow-[0_0_6px_rgb(143_216_255/0.6)]"
              initial={false}
              animate={{ opacity: isInView ? 1 : 0 }}
              transition={isReduced ? { duration: 0 } : { delay: i * HOUR_STAGGER_S, duration: DURATION.ledOff, ease: EASE_FILAMENT }}
            />
          </span>
        ))}
      </span>
      <span className="label-mono">{`7${NBSP}h`}</span>
    </div>
  );
}
