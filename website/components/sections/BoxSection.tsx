// STUB — to be built by the Box builder (see the spec, "01 · LA BOÎTE"). Extra files go in components/box/.
// Contract: export `BoxSection`; root is <SectionShell id="boite"> with header titleId "boite-titre".
import { SectionShell } from "@/components/ui/SectionShell";

export function BoxSection() {
  return (
    <SectionShell
      id="boite"
      header={{ index: "01", label: "LA BOÎTE", titleId: "boite-titre", title: "Une boîte au mur de chaque salle." }}
    >
      {null}
    </SectionShell>
  );
}
