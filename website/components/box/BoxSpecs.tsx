// Row 4: the spec strip (mono values separated by glyph capsules) and the honesty note in a hairline frame.
// Server component: static text only.
import { CornerMarks } from "@/components/ui/Technical";
import { NOTE, SPECS, SPECS_LABEL } from "@/components/box/copy";

export function BoxSpecs() {
  return (
    <div className="grid gap-6 lg:grid-cols-12 lg:gap-6">
      <ul
        aria-label={SPECS_LABEL}
        className="flex flex-wrap items-center gap-x-4 gap-y-3 border-y border-rule py-5 lg:col-span-7"
      >
        {SPECS.map((spec, i) => (
          <li key={spec} className="flex items-center gap-4">
            {i > 0 ? <span aria-hidden="true" className="glyph-capsules block h-2.5 w-[14px] text-dot-dim" /> : null}
            <span className="font-mono text-data uppercase tracking-[0.08em] text-ink tabular">{spec}</span>
          </li>
        ))}
      </ul>
      <aside className="relative border border-rule p-5 lg:col-span-5">
        <CornerMarks />
        <p className="label-mono mb-2">Note</p>
        <p className="max-w-[62ch] text-[0.9375rem] leading-relaxed text-ink-2">{NOTE}</p>
      </aside>
    </div>
  );
}
