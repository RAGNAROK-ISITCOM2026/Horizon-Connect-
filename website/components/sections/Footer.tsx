"use client";
// PIED DE PAGE. Outside <main>. Client only because « Retour à 22:00 » also resets the shared demo, so the
// story, the dashboard and the finale all start again from the same evening.
// The bottom strip is a standby light: every capsule off, one cyan at the end (the system is still watching).
import { NBSP, NNBSP } from "@/lib/copy";
import { resetDemo } from "@/lib/demo/useDemo";
import { Clock } from "@/components/ui/DotMatrixText";
import { GlyphStrip } from "@/components/ui/GlyphStrip";
import { Mascot } from "@/components/ui/Mascot";

const CREDIT = `Ragnarok — Nuit de l'Info 2026. Défi ALUCO${NNBSP}: connectivité et système intelligent.`;
const HONESTY =
  `Tous les chiffres de cette page sont des données de démo pour une soirée simulée${NNBSP}: 18${NBSP}PC dans 5${NBSP}salles. ` +
  "Les chiffres d'énergie sont des estimations, jamais des mesures.";
// Placeholder requested for the team credits; the maintainers fill in the names.
const TEAM = "Équipe · noms à compléter";

export function Footer() {
  return (
    <footer className="border-t border-rule">
      <div className="shell grid items-center gap-8 py-14 md:grid-cols-[auto_1fr_auto] md:gap-10 md:py-16">
        <Mascot mood="sleep" className="w-16" />
        <div className="flex max-w-[72ch] flex-col gap-2 font-mono text-data text-ink-3">
          <p>{CREDIT}</p>
          <p>{HONESTY}</p>
          <p className="label-mono">{TEAM}</p>
        </div>
        <a
          href="#histoire"
          onClick={() => resetDemo()}
          className="group inline-flex w-fit flex-col gap-2 font-mono text-[0.8125rem] font-bold uppercase tracking-[0.1em] text-ink"
        >
          <span>
            {"Retour à "}
            <Clock time="22:00" />
          </span>
          <span aria-hidden="true" className="glyph-capsules h-1 w-full text-ink-3 transition-colors duration-150 group-hover:text-ink" />
        </a>
      </div>
      <div className="shell pb-10">
        <GlyphStrip mode="off" />
      </div>
    </footer>
  );
}
