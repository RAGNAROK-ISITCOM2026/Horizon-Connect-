// Section scaffolding: the semantic <section>, the 1320px container, the mono index label
// ("02 — FONCTIONNEMENT"), the h2 and the lede. Server-safe (no hooks).
import type { ReactNode } from "react";
import { GlyphStrip } from "@/components/ui/GlyphStrip";

export interface MonoLabelProps {
  readonly children: ReactNode;
  readonly className?: string;
  readonly as?: "p" | "span" | "div";
}

/** Space Mono, 12px, uppercase, tracking 0.14em, ink-3. */
export function MonoLabel({ children, className = "", as: Tag = "p" }: MonoLabelProps) {
  return <Tag className={`label-mono ${className}`}>{children}</Tag>;
}

export function Container({ children, className = "" }: { readonly children: ReactNode; readonly className?: string }) {
  return <div className={`shell ${className}`}>{children}</div>;
}

export interface SectionHeaderProps {
  /** "01" … "05". */
  readonly index: string;
  /** Upper-case label after the index, e.g. "LA BOÎTE". */
  readonly label: string;
  /** id of the h2, referenced by the section's aria-labelledby. */
  readonly titleId: string;
  readonly title: ReactNode;
  readonly lede?: ReactNode;
  readonly className?: string;
}

/**
 * Glyph strip with the index label (fills cyan as the section is read), then the h2 (cols 1–8) and the lede.
 */
export function SectionHeader({ index, label, titleId, title, lede, className = "" }: SectionHeaderProps) {
  return (
    <header className={`mb-14 md:mb-20 ${className}`}>
      <GlyphStrip label={`${index} — ${label}`} className="mb-10 md:mb-14" />
      <div className="grid gap-6 lg:grid-cols-12 lg:gap-6">
        <h2 id={titleId} className="font-sans text-h2 font-medium text-ink lg:col-span-8">
          {title}
        </h2>
        {lede ? <p className="max-w-[34ch] text-lede text-ink-2 lg:col-span-4 lg:self-end">{lede}</p> : null}
      </div>
    </header>
  );
}

export interface SectionShellProps {
  /** Anchor id, e.g. "boite" (nav links and skip links point here). */
  readonly id: string;
  readonly header?: SectionHeaderProps;
  /** Label the section by its h2 (header.titleId) or by an explicit aria-label. */
  readonly ariaLabel?: string;
  readonly children: ReactNode;
  /** Extra classes on the <section> (background, overflow). */
  readonly className?: string;
  /** Classes on the inner container. */
  readonly containerClassName?: string;
}

/** <section id> + vertical rhythm clamp(96px, 14vw, 200px) + container + optional header. */
export function SectionShell({ id, header, ariaLabel, children, className = "", containerClassName = "" }: SectionShellProps) {
  return (
    <section
      id={id}
      aria-labelledby={header ? header.titleId : undefined}
      aria-label={header ? undefined : ariaLabel}
      className={`section-pad relative ${className}`}
    >
      <Container className={containerClassName}>
        {header ? <SectionHeader {...header} /> : null}
        {children}
      </Container>
    </section>
  );
}
