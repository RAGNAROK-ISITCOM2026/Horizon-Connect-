"use client";
// Fixed 64px bar, outside <main>. Monochrome; cyan only for what is live (the breathing "system running" dot,
// the clock's colon, the 18 PC LEDs, the active-section strip); red only for the one call to action.
// Width budget: logo + five indexed links + the red button need ~1220px, which the 1320px container only
// offers from 1440px; below that the links fold into the « Menu » sheet and the live status (clock + LEDs)
// takes their place from 1024px.
import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { motion } from "motion/react";
import { Clock, DotMatrixText } from "@/components/ui/DotMatrixText";
import { ButtonLink } from "@/components/ui/Button";
import { PcStrip } from "@/components/ui/PcGlyph";
import { useDemo } from "@/lib/demo/useDemo";
import { useReducedMotionSafe } from "@/lib/hooks/useReducedMotionSafe";
import { EASE_RELAY, EASE_SWEEP } from "@/lib/motion";
import type { Room } from "@/lib/types";

const LINKS = [
  { id: "boite", index: "01", label: "La boîte" },
  { id: "fonctionnement", index: "02", label: "Fonctionnement" },
  { id: "tableau-de-bord", index: "03", label: "Tableau de bord" },
  { id: "agent", index: "04", label: "L'agent" },
  { id: "pourquoi", index: "05", label: "Pourquoi pas une veille" },
] as const;

type SectionId = (typeof LINKS)[number]["id"];

const CTA = { href: "#tableau-de-bord", label: "Essayer le tableau de bord" } as const;
const MENU_ID = "menu-principal";
const WIDE = 1440;
const FOCUSABLE = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';
const STATUS_TEXT = "· SOIRÉE DÉMO";

/** The section whose band crosses the middle of the viewport, or null (hero, finale, footer). */
function useActiveSection(): SectionId | null {
  const [active, setActive] = useState<SectionId | null>(null);
  useEffect(() => {
    const visible = new Set<SectionId>();
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const id = entry.target.id as SectionId;
          if (entry.isIntersecting) visible.add(id);
          else visible.delete(id);
        });
        // In document order, the last one still crossing the band wins (sections can touch at the edges).
        setActive([...LINKS].reverse().find((link) => visible.has(link.id))?.id ?? null);
      },
      { rootMargin: "-45% 0px -50% 0px" },
    );
    LINKS.forEach((link) => {
      const section = document.getElementById(link.id);
      if (section) observer.observe(section);
    });
    return () => observer.disconnect();
  }, []);
  return active;
}

/** Modal sheet behaviour: Escape closes, Tab cycles inside the header, the page underneath does not scroll. */
function useMenuSheet(isOpen: boolean, close: () => void, headerRef: RefObject<HTMLElement | null>, toggleRef: RefObject<HTMLButtonElement | null>) {
  useEffect(() => {
    if (!isOpen) return;
    const header = headerRef.current;
    const root = document.documentElement;
    const previousOverflow = root.style.overflow;
    root.style.overflow = "hidden";
    header?.querySelector<HTMLElement>(`#${MENU_ID} a`)?.focus();

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        close();
        toggleRef.current?.focus();
        return;
      }
      if (event.key !== "Tab" || !header) return;
      const items = [...header.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.offsetParent !== null);
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    // The sheet is for narrow screens; widening past the breakpoint shows the inline links instead.
    const onResize = () => {
      if (window.innerWidth >= WIDE) close();
    };
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", onResize);
    return () => {
      root.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onResize);
    };
  }, [isOpen, close, headerRef, toggleRef]);
}

export function Nav() {
  const { rooms } = useDemo();
  const active = useActiveSection();
  const isReduced = useReducedMotionSafe();
  const [isOpen, setIsOpen] = useState(false);
  const headerRef = useRef<HTMLElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const close = useCallback(() => setIsOpen(false), []);
  useMenuSheet(isOpen, close, headerRef, toggleRef);

  return (
    <header ref={headerRef} className="fixed inset-x-0 top-0 z-50 h-16 border-b border-rule bg-night-0/70 backdrop-blur-md">
      <nav aria-label="Navigation principale" className="shell flex h-full items-center gap-6">
        <a href="#histoire" aria-label="Ragnarok, retour à 22:00" onClick={close} className="flex shrink-0 items-center gap-2.5 rounded-chip">
          <span aria-hidden="true" className="size-1.5 rounded-full bg-oled shadow-[0_0_6px_rgb(143_216_255/0.8)] animate-breathe" />
          <DotMatrixText size="logo" className="text-ink">RAGNAROK</DotMatrixText>
        </a>

        <div className="hidden min-w-0 flex-1 items-center justify-center gap-5 lg:flex min-[1440px]:hidden">
          <LiveStatus rooms={rooms} />
        </div>

        <ul className="hidden flex-1 items-center justify-center gap-6 min-[1440px]:flex">
          {LINKS.map((link) => (
            <li key={link.id}>
              <NavLink link={link} isActive={active === link.id} hasSlide={!isReduced} />
            </li>
          ))}
        </ul>

        <div className="ml-auto flex shrink-0 items-center gap-3 min-[1440px]:ml-0">
          {/* Wrapped: `hidden` on the link itself would fight the button's own inline-flex. */}
          <span className="hidden sm:block">
            <ButtonLink href={CTA.href} variant="action" size="sm">
              {CTA.label}
            </ButtonLink>
          </span>
          <button
            ref={toggleRef}
            type="button"
            aria-expanded={isOpen}
            aria-controls={MENU_ID}
            onClick={() => setIsOpen((open) => !open)}
            className="inline-flex min-h-10 items-center gap-2 rounded-full border border-white/20 px-4 font-mono text-[0.75rem] font-bold uppercase tracking-[0.1em] text-ink transition-colors duration-150 ease-relay hover:border-white/50 min-[1440px]:hidden"
          >
            <span aria-hidden="true" className={`size-1.5 rounded-full ${isOpen ? "bg-ink" : "border border-ink-2"}`} />
            {isOpen ? "Fermer" : "Menu"}
          </button>
        </div>
      </nav>
      {isOpen ? <MenuSheet rooms={rooms} active={active} isReduced={isReduced} onNavigate={close} /> : null}
    </header>
  );
}

/** « 22:00 · SOIRÉE DÉMO » and the 18 LEDs, live from the shared demo. */
function LiveStatus({ rooms }: { readonly rooms: readonly Room[] }) {
  return (
    <>
      <p className="whitespace-nowrap font-mono text-[0.75rem] uppercase tracking-[0.12em] text-ink-3">
        <Clock time="22:00" />
        <span className="hidden xl:inline"> {STATUS_TEXT}</span>
      </p>
      <PcStrip rooms={rooms} size="xs" />
    </>
  );
}

interface NavLinkProps {
  readonly link: (typeof LINKS)[number];
  readonly isActive: boolean;
  /** Slide the active strip from link to link (not with reduced motion). */
  readonly hasSlide: boolean;
}

function NavLink({ link, isActive, hasSlide }: NavLinkProps) {
  return (
    <a
      href={`#${link.id}`}
      aria-current={isActive ? "true" : undefined}
      className={`relative flex items-baseline gap-1.5 whitespace-nowrap rounded-chip py-2 font-mono text-[0.75rem] uppercase tracking-[0.12em] transition-colors duration-150 ease-relay hover:text-ink ${isActive ? "text-ink" : "text-ink-2"}`}
    >
      <span className="text-ink-3">{link.index}</span>
      {link.label}
      {isActive ? (
        <motion.span
          layoutId={hasSlide ? "nav-active-strip" : undefined}
          transition={{ duration: 0.24, ease: EASE_RELAY }}
          aria-hidden="true"
          className="glyph-capsules absolute -bottom-0.5 left-0 h-1.5 w-6 text-oled"
        />
      ) : null}
    </a>
  );
}

interface MenuSheetProps {
  readonly rooms: readonly Room[];
  readonly active: SectionId | null;
  readonly isReduced: boolean;
  readonly onNavigate: () => void;
}

/** Full-screen night panel under the bar: the five links in Doto, sweeping in one after the other. */
function MenuSheet({ rooms, active, isReduced, onNavigate }: MenuSheetProps) {
  return (
    <div
      id={MENU_ID}
      role="dialog"
      aria-modal="true"
      aria-label="Menu"
      className="fixed inset-x-0 bottom-0 top-16 overflow-y-auto bg-night-0 min-[1440px]:hidden"
    >
      <div className="shell flex min-h-full flex-col gap-10 py-8">
        <ol className="flex flex-col divide-y divide-rule border-y border-rule">
          {LINKS.map((link, i) => (
            <li key={link.id}>
              <motion.a
                href={`#${link.id}`}
                onClick={onNavigate}
                aria-current={active === link.id ? "true" : undefined}
                initial={isReduced ? false : { clipPath: "inset(0 100% 0 0)" }}
                animate={{ clipPath: "inset(0 0% 0 0)" }}
                transition={{ duration: 0.48, ease: EASE_SWEEP, delay: i * 0.06 }}
                className="flex items-baseline gap-4 py-4"
              >
                <span className="label-mono w-6 shrink-0">{link.index}</span>
                <DotMatrixText size="l" className={`text-[length:clamp(2rem,8vw,3.5rem)]! ${active === link.id ? "text-ink" : "text-ink-2"}`}>
                  {link.label}
                </DotMatrixText>
              </motion.a>
            </li>
          ))}
        </ol>
        <div className="mt-auto flex flex-col gap-6">
          <div className="flex flex-wrap items-center gap-4">
            <LiveStatus rooms={rooms} />
          </div>
          <ButtonLink href={CTA.href} variant="action" size="lg" onClick={onNavigate} className="w-full sm:w-auto sm:self-start">
            {CTA.label}
          </ButtonLink>
        </div>
      </div>
    </div>
  );
}
