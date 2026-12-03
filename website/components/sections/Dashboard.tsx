// 03 · TABLEAU DE BORD. Server shell (section, header, copy); the live panel is a client component because it
// reads the shared demo store.
import { SectionShell } from "@/components/ui/SectionShell";
import { DashboardPanel } from "@/components/dashboard/DashboardPanel";
import { NNBSP } from "@/lib/copy";

const TITLE = "Une seule page pour le gestionnaire.";
const LEDE = `Chaque salle, chaque PC, et quoi en faire. La mascotte de la boîte dit ce qu'elle ferait${NNBSP}; c'est vous qui décidez.`;

export function Dashboard() {
  return (
    <SectionShell
      id="tableau-de-bord"
      header={{ index: "03", label: "TABLEAU DE BORD", titleId: "tableau-de-bord-titre", title: TITLE, lede: LEDE }}
    >
      <DashboardPanel />
    </SectionShell>
  );
}
