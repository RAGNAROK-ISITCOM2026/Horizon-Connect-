"use client";
// Panel 07: the alerts, newest first, each with its kind glyph (ink, never red: an alert is a state), the
// PC, the backend's French message and how long it has lasted. A click selects the PC on the map. When all
// is well, the mascot says so, happily.
import type { AlertKind, Snapshot } from "@/lib/contract";
import { formatSince } from "@/lib/client/format";
import { ALERT_KIND_LABEL, newestFirst, pcFullName } from "@/lib/client/derive";
import { selectedPcStore } from "@/lib/client/uiState";
import { useSnapshot } from "@/lib/client/hooks/useLive";
import { Mascot } from "@/components/ui/Mascot";
import { Led, Panel, Waiting } from "@/components/ui/Panel";
import { PixelIcon, type PixelIconName } from "@/components/ui/Technical";

const SHOWN = 4;
const GLYPH: Record<AlertKind, PixelIconName> = { hot: "thermo", cpu: "chip", night_on: "moon", stale: "silence" };

interface AlertRow {
  readonly id: string;
  readonly kind: AlertKind;
  readonly pcId: string;
  readonly message: string;
  readonly since: string;
}

/** Rows with their relative time already worded: the list re-renders only when a sentence changes. */
const selectRows = (s: Snapshot | null): string | null =>
  s ? JSON.stringify(newestFirst(s.alerts).map((a): AlertRow => ({ id: a.id, kind: a.kind, pcId: a.pcId, message: a.message, since: formatSince(a.since, s.at) }))) : null;

function AlertItem({ alert, isNewest }: { readonly alert: AlertRow; readonly isNewest: boolean }) {
  return (
    <li className="animate-rise">
      <button
        type="button"
        onClick={() => selectedPcStore.set(alert.pcId)}
        className="grid w-full grid-cols-[2rem_minmax(0,1fr)] gap-3 rounded-card border border-transparent px-2 py-2.5 text-left transition-colors hover:border-rule hover:bg-night-2"
        aria-label={`${ALERT_KIND_LABEL[alert.kind]}, ${pcFullName(alert.pcId)}${" "}: ${alert.message}, ${alert.since}. Voir le PC.`}
      >
        <span className="relative grid h-8 w-8 place-items-center rounded-chip border border-rule-strong bg-night-2 text-ink">
          <PixelIcon name={GLYPH[alert.kind]} size={13} />
          {isNewest ? <Led tone="ink" isBlinking size={6} className="absolute -right-1 -top-1" /> : null}
        </span>
        <span className="min-w-0">
          <span className="flex items-baseline justify-between gap-3">
            <span className="truncate text-[0.8125rem] font-medium text-ink">{pcFullName(alert.pcId)}</span>
            <span className="shrink-0 font-mono text-[0.6875rem] text-ink-3">{alert.since}</span>
          </span>
          <span className="block text-[0.8125rem] leading-snug text-ink-2">{alert.message}</span>
        </span>
      </button>
    </li>
  );
}

function AllClear() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 py-6 text-center">
      <div className="oled-glow rounded-oled border border-rule bg-oled-black p-2">
        <Mascot mood="happy" hasScreen className="w-20" />
      </div>
      <p className="text-ink">{"Rien à signaler"}</p>
      <p className="max-w-[28ch] text-[0.8125rem] text-ink-3">Aucun PC trop chaud, trop chargé ou oublié allumé cette nuit.</p>
    </div>
  );
}

export function AlertsFeed() {
  const raw = useSnapshot(selectRows);
  const rows: readonly AlertRow[] | null = raw ? JSON.parse(raw) : null;
  const count = rows?.length ?? 0;
  return (
    <Panel className="h-full" id="alertes" index="07" title="Alertes" note={count ? `${count} en cours, la plus récente en haut.` : "Ce qui demande un coup d'œil."}>
      {rows === null ? <Waiting /> : count === 0 ? <AllClear /> : (
        <>
          <ul className="-mx-2 flex flex-col gap-0.5">
            {rows.slice(0, SHOWN).map((alert, i) => <AlertItem key={alert.id} alert={alert} isNewest={i === 0} />)}
          </ul>
          {count > SHOWN ? <p className="mt-2 font-mono text-[0.75rem] text-ink-3">{`+ ${count - SHOWN} autres`}</p> : null}
        </>
      )}
    </Panel>
  );
}
