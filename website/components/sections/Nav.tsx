// STUB — to be built by the Nav builder (see the spec, "NAV"). Fixed 64px bar, outside <main>.
// Contract: export `Nav`; render a <header> with a <nav aria-label="Navigation principale"> linking to
// #boite, #fonctionnement, #tableau-de-bord, #agent, #pourquoi, and the red CTA to #tableau-de-bord.
import { DotMatrixText } from "@/components/ui/DotMatrixText";

export function Nav() {
  return (
    <header className="fixed inset-x-0 top-0 z-50 h-16 border-b border-rule bg-night-0/70 backdrop-blur-md">
      <div className="shell flex h-full items-center">
        <a href="#histoire" aria-label="Ragnarok, retour à 22:00">
          <DotMatrixText size="logo">RAGNAROK</DotMatrixText>
        </a>
      </div>
    </header>
  );
}
