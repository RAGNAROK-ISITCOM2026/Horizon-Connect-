"use client";
// The column beside the 3D stage: the live screen big, the knob buttons, the two view toggles, the help line
// and the box's four functions.
import { Button } from "@/components/ui/Button";
import { BoxControls, LiveBoxScreen } from "@/components/ui/LiveBox";
import { NBSP } from "@/lib/copy";
import { FUNCTIONS, PANEL } from "@/components/box/copy";

export interface BoxPanelProps {
  readonly isGhost: boolean;
  readonly isExploded: boolean;
  /** False once the stage fell back to the photo: the 3D toggles are then hidden. */
  readonly is3d: boolean;
  readonly onToggleGhost: () => void;
  readonly onToggleExploded: () => void;
  readonly className?: string;
}

function ViewToggles({ isGhost, isExploded, onToggleGhost, onToggleExploded }: Omit<BoxPanelProps, "is3d" | "className">) {
  return (
    <div role="group" aria-label="Vues de la boîte en 3D" className="flex flex-wrap gap-2">
      <Button variant="toggle" size="sm" aria-pressed={isGhost} onClick={onToggleGhost}>{PANEL.ghost}</Button>
      <Button variant="toggle" size="sm" aria-pressed={isExploded} onClick={onToggleExploded}>{PANEL.exploded}</Button>
    </div>
  );
}

function FunctionList() {
  return (
    <section aria-labelledby="boite-fonctions">
      <h3 id="boite-fonctions" className="label-mono mb-2">{PANEL.functionsTitle}</h3>
      <ol className="divide-y divide-rule border-y border-rule">
        {FUNCTIONS.map((f, i) => (
          <li key={f.title} className="grid grid-cols-[3.75rem_1fr] gap-4 py-5 sm:grid-cols-[4.5rem_1fr]">
            {/* Doto numbers at 40px, as the spec allows for step numbers; the <ol> already numbers for screen readers. */}
            <span aria-hidden="true" className="font-dot dot-round text-[2.5rem] font-extrabold leading-none text-ink">
              {String(i + 1).padStart(2, "0")}
            </span>
            <div>
              <h4 className="text-h3 font-medium text-ink">{f.title}</h4>
              <p className="mt-1 max-w-[62ch] text-ink-2">{f.text}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function BoxPanel({ is3d, className = "", ...toggles }: BoxPanelProps) {
  return (
    <div className={`flex flex-col gap-7 ${className}`}>
      <figure>
        <LiveBoxScreen className="w-full" />
        <figcaption aria-hidden="true" className="mt-3 flex items-center justify-between gap-4">
          <span className="label-mono">{PANEL.screenCaption}</span>
          <span className="label-mono tabular">{`128${NBSP}×${NBSP}32 · 1${NBSP}BIT`}</span>
        </figcaption>
      </figure>
      <BoxControls />
      {is3d ? <ViewToggles {...toggles} /> : null}
      <p className="max-w-[62ch] text-ink-2">{PANEL.help}</p>
      <FunctionList />
    </div>
  );
}
