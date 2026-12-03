// STUB — to be built by the Why builder (see the spec, "05 · POURQUOI PAS UNE MISE EN VEILLE").
// Contract: export `WhyNotSleep`; root is <SectionShell id="pourquoi"> with header titleId "pourquoi-titre".
import { SectionShell } from "@/components/ui/SectionShell";

export function WhyNotSleep() {
  return (
    <SectionShell
      id="pourquoi"
      header={{ index: "05", label: "POURQUOI PAS UNE VEILLE", titleId: "pourquoi-titre", title: "Pourquoi pas une simple mise en veille ?" }}
    >
      {null}
    </SectionShell>
  );
}
