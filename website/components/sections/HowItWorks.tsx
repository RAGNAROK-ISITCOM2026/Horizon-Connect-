// 02 · FONCTIONNEMENT — from a forgotten PC to a dark room, step by step. Server shell; the steps and the
// playback are one client component (components/story/HowDemo.tsx) because they share the playback state.
import { SectionShell } from "@/components/ui/SectionShell";
import { HowDemo } from "@/components/story/HowDemo";

export function HowItWorks() {
  return (
    <SectionShell
      id="fonctionnement"
      header={{
        index: "02",
        label: "FONCTIONNEMENT",
        titleId: "fonctionnement-titre",
        title: "D'un PC oublié à une salle noire.",
        lede: "Personne n'a besoin d'arpenter les couloirs la nuit. Chaque étape attend la précédente.",
      }}
    >
      <HowDemo />
    </SectionShell>
  );
}
