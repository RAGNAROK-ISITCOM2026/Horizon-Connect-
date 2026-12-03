// STUB — to be built by the Agent builder (see the spec, "04 · L'AGENT").
// Contract: export `AgentSection`; root is <SectionShell id="agent"> with header titleId "agent-titre".
import { SectionShell } from "@/components/ui/SectionShell";

export function AgentSection() {
  return (
    <SectionShell
      id="agent"
      header={{ index: "04", label: "L'AGENT", titleId: "agent-titre", title: "Un petit agent sur chaque PC." }}
    >
      {null}
    </SectionShell>
  );
}
