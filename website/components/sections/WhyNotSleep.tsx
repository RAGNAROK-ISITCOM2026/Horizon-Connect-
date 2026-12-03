// 05 · POURQUOI PAS UNE VEILLE — a sleep timer on each PC compared with Ragnarok. Server component.
// Both markups are rendered and toggled by CSS (display:none also hides the other one from screen readers):
// a real <table> from 768px, one card per question below, so nothing is hidden and nothing scrolls sideways.
// The hovered row lights up with a dot sweep, left to right, in pure CSS (frozen by the reduced-motion rule).
import type { ReactNode } from "react";
import { NNBSP } from "@/lib/copy";
import { Reveal } from "@/components/ui/Reveal";
import { SectionShell } from "@/components/ui/SectionShell";
import { PcGlyph } from "@/components/ui/PcGlyph";
import { PixelIcon } from "@/components/ui/Technical";
import { DURATION } from "@/lib/motion";

interface Comparison {
  readonly question: string;
  readonly timer: string;
  readonly ragnarok: string;
}

const ROWS: readonly Comparison[] = [
  { question: "Qui voit quoi", timer: "Personne. Chaque PC décide seul.", ragnarok: "Le gestionnaire voit toute l'école sur une seule page." },
  { question: "Avant d'éteindre", timer: "Rien. Le délai expire, le PC s'endort.", ragnarok: "Il vérifie si quelqu'un est connecté et si une tâche longue tourne." },
  {
    question: "Travail non enregistré",
    timer: "Perdu. Ou la minuterie finit désactivée par des utilisateurs agacés.",
    ragnarok: "L'utilisateur est prévenu et peut annuler.",
  },
  { question: "Exceptions", timer: "Réglées à la main, machine par machine.", ragnarok: `Des règles par salle${NNBSP}: jours d'examen, serveurs, tâches longues.` },
  { question: "Et après", timer: "Aucune trace de ce qui a été gaspillé.", ragnarok: "Une vue mensuelle du gaspillage par salle, pour ajuster les horaires." },
];

const COPY = {
  caption: "Minuterie de veille sur chaque PC, comparée à Ragnarok",
  question: "Question",
  timer: "Minuterie sur chaque PC",
  timerShort: "Minuterie",
  ragnarok: "Ragnarok",
} as const;

export function WhyNotSleep() {
  return (
    <SectionShell
      id="pourquoi"
      header={{
        index: "05",
        label: "POURQUOI PAS UNE VEILLE",
        titleId: "pourquoi-titre",
        title: `Pourquoi pas une simple mise en veille${NNBSP}?`,
        lede: "Une minuterie agit PC par PC. Et elle ne regarde pas avant d'agir.",
      }}
    >
      <ComparisonTable />
      <ComparisonCards />
    </SectionShell>
  );
}

// ── ≥ 768px: the table ──

// Each cell carries its own slice of the sweep, delayed by column, so the light crosses the row in ~300ms.
const SWEEP =
  "relative before:pointer-events-none before:absolute before:inset-0 before:bg-night-2 before:content-[''] " +
  "before:bg-[radial-gradient(circle,var(--color-dot-dim)_1px,transparent_1.4px)] before:bg-[length:6px_6px] " +
  "before:[clip-path:inset(0_100%_0_0)] before:transition-[clip-path] before:duration-150 before:ease-linear " +
  "group-hover:before:[clip-path:inset(0_0_0_0)]";
const SWEEP_DELAY = ["before:delay-0", "before:delay-75", "before:delay-150"] as const;
const CELL = "px-5 py-6 align-top lg:px-6";
// label-mono hard-codes ink-3; the Ragnarok label is the same mono style in ink, spelled out to avoid a
// colour-utility conflict.
const LABEL_INK = "font-mono text-label font-normal uppercase tracking-[0.14em] text-ink";

/** Cell content sits above the cell's sweep layer (::before), hence relative. */
function Cell({ children }: { readonly children: ReactNode }) {
  return <span className="relative flex items-start gap-3">{children}</span>;
}

function ComparisonTable() {
  return (
    <Reveal className="hidden md:block">
      <table className="w-full border-collapse text-left">
        <caption className="sr-only">{COPY.caption}</caption>
        <colgroup>
          <col className="w-[24%]" />
          <col className="w-[38%]" />
          <col className="w-[38%]" />
        </colgroup>
        <thead>
          <tr className="border-b border-rule-strong">
            <th scope="col" className={`${CELL} label-mono font-normal`}>{COPY.question}</th>
            <th scope="col" className={`${CELL} label-mono font-normal`}>{COPY.timer}</th>
            <th scope="col" className={`${CELL} ${LABEL_INK}`}>{COPY.ragnarok}</th>
          </tr>
        </thead>
        <tbody>
          {ROWS.map((row) => (
            <tr key={row.question} className="group border-b border-rule">
              <th scope="row" className={`${CELL} ${SWEEP} ${SWEEP_DELAY[0]} text-h3 font-medium text-ink`}>
                <Cell>{row.question}</Cell>
              </th>
              <td className={`${CELL} ${SWEEP} ${SWEEP_DELAY[1]} text-ink-3`}>
                <Cell>
                  <PcGlyph state="off" size="md" className="mt-[0.45em]" />
                  {row.timer}
                </Cell>
              </td>
              <td className={`${CELL} ${SWEEP} ${SWEEP_DELAY[2]} text-ink`}>
                <Cell>
                  <PixelIcon name="check" size={14} className="mt-[0.3em] shrink-0 text-oled" />
                  {row.ragnarok}
                </Cell>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Reveal>
  );
}

// ── < 768px: one card per question ──

function ComparisonCards() {
  return (
    <div className="space-y-4 md:hidden">
      {ROWS.map((row, i) => {
        const titleId = `pourquoi-q-${i}`;
        return (
          <Reveal key={row.question} delay={i * DURATION.stagger}>
            <div role="group" aria-labelledby={titleId} className="rounded-card border border-rule bg-night-1 p-5">
              <h3 id={titleId} className="text-h3 font-medium text-ink">{row.question}</h3>
              <div className="mt-4 border-t border-rule pt-4">
                <p className="label-mono">{COPY.timerShort}</p>
                <p className="mt-2 flex items-start gap-3 text-ink-3">
                  <PcGlyph state="off" size="md" className="mt-[0.45em]" />
                  {row.timer}
                </p>
              </div>
              <div className="mt-4 border-t border-rule pt-4">
                <p className={LABEL_INK}>{COPY.ragnarok}</p>
                <p className="mt-2 flex items-start gap-3 text-ink">
                  <PixelIcon name="check" size={14} className="mt-[0.3em] shrink-0 text-oled" />
                  {row.ragnarok}
                </p>
              </div>
            </div>
          </Reveal>
        );
      })}
    </div>
  );
}
