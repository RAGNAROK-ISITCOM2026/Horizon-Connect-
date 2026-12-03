"use client";
// Row 2: the six screens of the box, drawn pixel for pixel by the real screen code (drawGalleryScreen) with a
// live mascot. 3 × 2 on desktop, 2 columns on tablet, and a scroll-snap row on phones that scrolls inside its
// own container, so the page itself never scrolls sideways.
import { OledFrame, type OledDraw } from "@/components/ui/OledScreen";
import { Reveal } from "@/components/ui/Reveal";
import { DURATION } from "@/lib/motion";
import { BOX_ROOM, initialRooms } from "@/lib/demo/rooms";
import { drawGalleryScreen, type GalleryKey } from "@/lib/oled/screens";
import { drawMascot } from "@/lib/oled/mascot";
import { GALLERY, GALLERY_CARDS } from "@/components/box/copy";

/** The gallery always shows Labo B at 22:00, whatever the visitor did to the demo meanwhile. */
const LAB_B = initialRooms()[BOX_ROOM];

const drawFor = (key: GalleryKey): OledDraw => (o, _now, clock) => {
  const mood = drawGalleryScreen(o, key, LAB_B);
  drawMascot(o, mood, clock, mood !== "sleep");
};

export function ScreenGallery() {
  return (
    <div>
      <div className="mb-10 grid gap-4 lg:grid-cols-12 lg:gap-6">
        <h3 className="text-h3 font-medium text-ink lg:col-span-5">{GALLERY.title}</h3>
        <p className="max-w-[62ch] text-ink-2 lg:col-span-6 lg:col-start-7">{GALLERY.lede}</p>
      </div>
      <div
        role="region"
        aria-label={GALLERY.regionLabel}
        tabIndex={0}
        className="-mx-[clamp(20px,5vw,72px)] snap-x snap-mandatory overflow-x-auto overscroll-x-contain px-[clamp(20px,5vw,72px)] pb-4 [scrollbar-width:thin] md:mx-0 md:overflow-visible md:px-0 md:pb-0"
      >
        <ul className="flex gap-4 md:grid md:grid-cols-2 md:gap-5 lg:grid-cols-3 lg:gap-6">
          {GALLERY_CARDS.map((card, i) => (
            <Reveal
              key={card.key}
              as="li"
              delay={(i % 3) * DURATION.stagger}
              className="w-[80%] shrink-0 snap-start rounded-card border border-rule bg-night-1 p-4 sm:w-[60%] md:w-auto md:p-5"
            >
              <OledFrame draw={drawFor(card.key)} hasGrid />
              <div className="mt-5 flex items-baseline gap-3">
                <span aria-hidden="true" className="label-mono tabular">{String(i + 1).padStart(2, "0")}</span>
                <h4 className="text-h3 font-medium text-ink">{card.title}</h4>
              </div>
              <p className="mt-2 text-ink-2">{card.text}</p>
            </Reveal>
          ))}
        </ul>
      </div>
    </div>
  );
}
