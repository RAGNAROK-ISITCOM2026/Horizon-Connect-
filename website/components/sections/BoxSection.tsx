// 01 · LA BOÎTE: the box on the wall, in 3D and live (row 1), its six screens (row 2), the mascot's five moods
// (row 3), then the specs and the honesty note (row 4). Server component; the interactive rows are client
// components of their own, and the 3D canvas is loaded client-only inside BoxStage.
import { SectionShell } from "@/components/ui/SectionShell";
import { GlyphStrip } from "@/components/ui/GlyphStrip";
import { BoxExplorer } from "@/components/box/BoxExplorer";
import { ScreenGallery } from "@/components/box/ScreenGallery";
import { MoodShowcase } from "@/components/box/MoodShowcase";
import { BoxSpecs } from "@/components/box/BoxSpecs";
import { HEADER } from "@/components/box/copy";

export function BoxSection() {
  return (
    <SectionShell
      id="boite"
      header={{ index: "01", label: "LA BOÎTE", titleId: "boite-titre", title: HEADER.title, lede: HEADER.lede }}
    >
      <BoxExplorer />
      <GlyphStrip className="mb-12 mt-28 md:mb-16 md:mt-40" />
      <ScreenGallery />
      <GlyphStrip className="mb-12 mt-28 md:mb-16 md:mt-40" />
      <MoodShowcase />
      <div className="mt-28 md:mt-40">
        <BoxSpecs />
      </div>
    </SectionShell>
  );
}
