// 04 · L'AGENT — what the small program on each PC reports, what it never reads, and how the energy
// estimate is computed. Server shell: only the locked switches, the hour capsules and the live line are
// client components (components/story/*). Privacy is the visual contrast here: live cyan values on the
// left, struck-through, locked rows on the right.
import { NBSP, NNBSP } from "@/lib/copy";
import { Reveal } from "@/components/ui/Reveal";
import { SectionShell } from "@/components/ui/SectionShell";
import { CornerMarks, SpecList, type SpecRow } from "@/components/ui/Technical";
import { DURATION } from "@/lib/motion";
import { EnergyFormula } from "@/components/story/EnergyFormula";
import { LiveEnergyLine } from "@/components/story/LiveEnergyLine";
import { LockedSwitches } from "@/components/story/LockedSwitches";

/** Static id: this section appears once on the page. */
const NEVER_NOTE_ID = "agent-jamais-note";

// Demo values for one Labo B PC (spec §5, « Ce qu'il remonte »).
const REPORT_ROWS: readonly SpecRow[] = [
  { label: "Temps depuis le dernier clic ou la dernière frappe", value: `2${NBSP}h${NBSP}05${NBSP}min`, isLive: true },
  { label: "Processeur", value: `1${NBSP}%`, isLive: true },
  { label: "Session ouverte", value: "non", isLive: true },
  { label: "Tâche longue (sauvegarde, rendu, mise à jour)", value: "aucune", isLive: true },
];

export function AgentSection() {
  return (
    <SectionShell
      id="agent"
      header={{
        index: "04",
        label: "L'AGENT",
        titleId: "agent-titre",
        title: "Un petit agent sur chaque PC.",
        lede: "Il remonte ce qui compte pour l'énergie, et rien d'autre. Il ne voit jamais ce que font les élèves.",
      }}
    >
      <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_2px_minmax(0,1fr)] lg:gap-16">
        <Reveal>
          <h3 className="text-h3 font-medium text-ink">Ce qu&apos;il remonte</h3>
          <p className="mt-2 max-w-[44ch] text-ink-2">Exemple de rapport d&apos;un PC du labo B (valeurs de démo).</p>
          <ReportCard />
        </Reveal>
        <DotRule />
        <Reveal delay={DURATION.stagger}>
          <h3 className="text-h3 font-medium text-ink">Ce qu&apos;il ne lit jamais</h3>
          <p id={NEVER_NOTE_ID} className="mt-2 mb-6 max-w-[44ch] text-ink-2">
            {`Rien de tout ça ne quitte le PC${NNBSP}: l'agent ne le regarde même pas.`}
          </p>
          <LockedSwitches noteId={NEVER_NOTE_ID} />
        </Reveal>
      </div>
      <EnergyEstimate />
    </SectionShell>
  );
}

function ReportCard() {
  return (
    <div className="relative mt-6 rounded-card border border-rule bg-night-1 p-5 sm:p-6">
      <CornerMarks />
      <div className="flex items-center justify-between gap-4 border-b border-rule pb-3">
        <p className="label-mono">Rapport · Labo B · PC 2 · Démo</p>
        {/* A live report: the one breathing dot of this card. */}
        <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 animate-breathe rounded-full bg-oled" />
      </div>
      <SpecList rows={REPORT_ROWS} />
    </div>
  );
}

/** The vertical dot line between the two columns (horizontal once they stack). */
function DotRule() {
  return (
    <div
      aria-hidden="true"
      className={
        "h-0.5 w-full bg-[radial-gradient(circle,var(--color-rule-strong)_1px,transparent_1.5px)] bg-[length:6px_2px] " +
        "lg:h-auto lg:w-0.5 lg:bg-[length:2px_6px]"
      }
    />
  );
}

function EnergyEstimate() {
  return (
    <div className="mt-24 border-t border-rule pt-12 md:mt-32 md:pt-16">
      <div className="mb-10 flex flex-wrap items-center gap-4 md:mb-14">
        <h3 className="text-h3 font-medium text-ink">Comment on estime l&apos;énergie</h3>
        <span className="label-mono rounded-chip border border-rule-strong px-2 py-1">Estimation</span>
      </div>
      <Reveal>
        <EnergyFormula />
      </Reveal>
      <div className="mt-14 grid gap-8 lg:grid-cols-12 lg:gap-6">
        <div className="lg:col-span-7">
          <LiveEnergyLine />
        </div>
        <p className="relative rounded-card border border-rule p-5 text-[0.9375rem] leading-relaxed text-ink-2 lg:col-span-5">
          <span className="label-mono mb-2 block">À savoir</span>
          Un PC ne peut pas mesurer sa propre consommation à la prise. Chaque chiffre d&apos;énergie de cette page est
          donc une estimation, toujours marquée ≈.
        </p>
      </div>
    </div>
  );
}
