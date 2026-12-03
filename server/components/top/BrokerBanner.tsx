"use client";
// Said clearly when the backend loses the MQTT broker: the figures on screen are the last known ones.
// Ink text with a blinking ink LED: an outage is a state, and red is reserved for actions.
import type { Snapshot } from "@/lib/contract";
import { formatSince } from "@/lib/client/format";
import { useSnapshot } from "@/lib/client/hooks/useLive";
import { Led } from "@/components/ui/Panel";

const selectDown = (s: Snapshot | null): boolean => s !== null && !s.isBrokerConnected;
/** The most recent PC message, i.e. when the data froze. */
const selectFrozenSince = (s: Snapshot | null): string | null => {
  if (!s || s.isBrokerConnected) return null;
  const last = s.pcs.reduce<string | null>((max, pc) => (pc.lastSeen && (!max || pc.lastSeen > max) ? pc.lastSeen : max), null);
  return last ? formatSince(last, s.at) : null;
};

export function BrokerBanner() {
  const isDown = useSnapshot(selectDown);
  const frozenSince = useSnapshot(selectFrozenSince);
  return (
    <div role="status" aria-live="polite">
      {isDown ? (
        <div className="border-b border-rule-strong bg-night-2">
          <p className="shell flex items-center gap-3 py-2.5 text-data text-ink">
            <Led tone="ink" isBlinking />
            <strong className="font-medium">Courtier MQTT injoignable — données figées</strong>
            <span className="text-ink-2">
              {frozenSince ? `Dernière mesure reçue ${frozenSince}. ` : ""}
              {"Les agents des PC ne peuvent plus être lus ; la page reprendra seule dès son retour."}
            </span>
          </p>
        </div>
      ) : null}
    </div>
  );
}
