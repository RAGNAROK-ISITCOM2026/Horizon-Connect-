"use client";
// "Suggestions": what the mascot would do, ranked by the store's narration (suggestionsFor). Colour rule:
// only switching off is red ("Éteindre N PC"); warning a user and keeping a PC on are the visitor's choice,
// so they are ghost buttons; a PC running a long job gets a lock and no button at all.
import { useRef, useState } from "react";
import type { Room, Suggestion } from "@/lib/types";
import { allPcs, countIdle, isSafeToClose, WARNING_MS } from "@/lib/demo/rooms";
import { formatCountdown } from "@/lib/copy";
import { NOTHING_LEFT, suggestionsFor } from "@/lib/demo/narration";
import { cancelWarning, closeRoom, warnRoom } from "@/lib/demo/useDemo";
import { useFrame } from "@/lib/hooks/useFrame";
import { Button } from "@/components/ui/Button";
import { PcGlyph } from "@/components/ui/PcGlyph";
import { PixelIcon } from "@/components/ui/Technical";
import { useFocusKeeper } from "@/components/dashboard/useFocusKeeper";

const CARD = "flex flex-col gap-4 rounded-card border border-rule bg-night-2/60 p-4 sm:flex-row sm:items-start sm:gap-5 sm:p-5";

/** Demo time runs at one second per minute; ticked at 4 fps from the shared loop, never during render. */
function Countdown({ warnUntil }: { readonly warnUntil: number }) {
  const [text, setText] = useState(() => formatCountdown(WARNING_MS));
  useFrame((now) => setText(formatCountdown(warnUntil - now)), true, 4);
  // Doto at 36px (never under 32px); cyan because the countdown is live.
  return <span className="font-dot dot-square text-[2.25rem] font-extrabold leading-none text-oled glow-text tabular">{text}</span>;
}

/** The shape column: the PCs this suggestion is about, read by shape (spec §0), or the lock. */
function KindMark({ item, room }: { readonly item: Suggestion; readonly room: Room }) {
  if (item.kind === "keep") return <PixelIcon name="lock" size={14} className="text-ink-2" />;
  if (item.kind === "warned") return <PcGlyph state="warned" size="md" />;
  const count = item.kind === "close" ? room.pcs.filter(isSafeToClose).length : 1;
  return (
    <span className="flex gap-1.5">
      {Array.from({ length: count }, (_, i) => <PcGlyph key={i} state="idle" size="md" delayMs={i * 120} />)}
    </span>
  );
}

function WarnedNotice({ item, roomName }: { readonly item: Suggestion; readonly roomName: string }) {
  const pcIndex = item.pcIndex ?? 0;
  return (
    <div role="group" aria-label={`Avertissement affiché sur le PC de l'utilisateur, ${roomName}`} className="mt-4 rounded-card border border-oled-line bg-black p-4">
      <p className="font-mono text-data text-ink">{"Ce PC s'éteint dans"}</p>
      <p className="mt-2"><Countdown warnUntil={item.warnUntil} /></p>
      <p className="mt-3 text-data text-ink-2">{item.detail}</p>
      <Button size="sm" className="mt-4" data-cancel="" onClick={() => cancelWarning(item.roomIndex, pcIndex)}>
        {item.actionLabel}
      </Button>
    </div>
  );
}

function Action({ item }: { readonly item: Suggestion }) {
  if (item.kind === "close") {
    return <Button variant="action" size="sm" onClick={() => closeRoom(item.roomIndex)}>{item.actionLabel}</Button>;
  }
  if (item.kind === "warn") return <Button size="sm" onClick={() => warnRoom(item.roomIndex)}>{item.actionLabel}</Button>;
  return null;
}

function SuggestionCard({ item, room }: { readonly item: Suggestion; readonly room: Room }) {
  const isWarned = item.kind === "warned";
  return (
    <li className={CARD}>
      <span className="flex h-6 shrink-0 items-center sm:w-16" aria-hidden="true">
        <KindMark item={item} room={room} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-ink">{item.text}</p>
        {isWarned ? <WarnedNotice item={item} roomName={room.name} /> : <p className="mt-1 text-data text-ink-2">{item.detail}</p>}
      </div>
      {isWarned ? null : <div className="shrink-0 self-start"><Action item={item} /></div>}
    </li>
  );
}

const itemKey = (s: Suggestion): string => `${s.kind}-${s.roomIndex}-${s.pcIndex ?? "x"}`;

export function Suggestions({ rooms }: { readonly rooms: readonly Room[] }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const items = suggestionsFor(rooms);
  const isNothingLeft = countIdle(allPcs(rooms)) === 0;
  const renderKey = `${isNothingLeft}|${items.map(itemKey).join()}`;
  const focusHandlers = useFocusKeeper(containerRef, headingRef, renderKey);

  return (
    <div ref={containerRef} {...focusHandlers}>
      <h3 ref={headingRef} tabIndex={-1} className="text-h3 font-medium text-ink">
        Suggestions
      </h3>
      <ul className="mt-5 flex flex-col gap-3">
        {isNothingLeft ? (
          <li className="flex items-center gap-3 rounded-card border border-rule p-4 text-ink">
            <PixelIcon name="check" size={14} className="text-ink" />
            {NOTHING_LEFT}
          </li>
        ) : null}
        {items.map((item) => (
          <SuggestionCard key={itemKey(item)} item={item} room={rooms[item.roomIndex]} />
        ))}
      </ul>
    </div>
  );
}
