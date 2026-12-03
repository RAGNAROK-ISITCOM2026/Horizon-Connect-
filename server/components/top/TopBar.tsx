"use client";
// The top bar: wordmark, the box's OLED with the live mascot, the school, its clock (school timezone), the
// connection LED and the settings button. Sticky, so the state of the link is always in view.
import { useEffect, useState } from "react";
import type { Snapshot } from "@/lib/contract";
import { formatDay, formatHm } from "@/lib/client/time";
import { settingsOpenStore } from "@/lib/client/uiState";
import { useConnection, useSnapshot } from "@/lib/client/hooks/useLive";
import { Button } from "@/components/ui/Button";
import { DotText } from "@/components/ui/DotFigure";
import { Led } from "@/components/ui/Panel";
import { PixelIcon } from "@/components/ui/Technical";
import { BoxOled } from "@/components/top/BoxOled";

const SCHOOL_NAME = "Horizon Connect";
const selectTimezone = (s: Snapshot | null): string | null => s?.settings.timezone ?? null;
const selectBroker = (s: Snapshot | null): boolean | null => s?.isBrokerConnected ?? null;

/** The current time, ticking every second, read only in effects (never during render: prerender-safe). */
function useNow(): number | null {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = (): void => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const timer = setInterval(tick, 1000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, []);
  return now;
}

function SchoolClock() {
  const timezone = useSnapshot(selectTimezone);
  const now = useNow();
  const hm = now !== null && timezone ? formatHm(now, timezone) : "--:--";
  const [hours, minutes] = hm.split(":");
  return (
    <div className="flex flex-col items-end">
      <p className="font-dot dot-square text-[2rem] font-extrabold leading-none text-ink tabular">
        <span className="sr-only">{`Heure de l'école${" "}: ${hours} h ${minutes}`}</span>
        <span aria-hidden="true">{hours}</span>
        <span aria-hidden="true" className="animate-blink text-oled">:</span>
        <span aria-hidden="true">{minutes}</span>
      </p>
      <p className="label-mono mt-1 whitespace-nowrap">
        {now !== null && timezone ? formatDay(now, timezone) : "Heure de l'école"}
        {/* The zone name is the widest part of the bar: below 1280 px the school name needs the room. */}
        {now !== null && timezone ? <span className="hidden xl:inline">{` · ${timezone}`}</span> : null}
      </p>
    </div>
  );
}

function ConnectionStatus() {
  const connection = useConnection();
  const isBrokerConnected = useSnapshot(selectBroker);
  const isLive = connection === "live";
  const isBrokerDown = isLive && isBrokerConnected === false;
  const text = isBrokerDown ? "Courtier injoignable" : isLive ? "En direct" : connection === "reconnecting" ? "Reconnexion…" : "Connexion…";
  return (
    <p role="status" className="flex items-center gap-2.5 font-mono text-[0.75rem] uppercase tracking-[0.12em] text-ink-2">
      <Led tone={isBrokerDown ? "ink" : isLive ? "on" : "mid"} isBreathing={isLive && !isBrokerDown} isBlinking={!isLive || isBrokerDown} size={9} />
      <span className="whitespace-nowrap">{text}</span>
    </p>
  );
}

export function TopBar() {
  return (
    <header className="sticky top-0 z-30 border-b border-rule bg-night-0/85 backdrop-blur-md">
      <div className="shell flex min-h-[84px] items-center gap-5 py-3 xl:gap-8">
        <div className="flex flex-col gap-1.5">
          <DotText size="logo" as="p" isLive>RAGNAROK</DotText>
          <p className="label-mono whitespace-nowrap">Serveur · supervision</p>
        </div>
        <BoxOled />
        <div className="hidden min-w-0 border-l border-rule pl-5 lg:block xl:pl-8">
          <p className="label-mono">École</p>
          <h1 className="truncate text-[1.125rem] font-medium leading-tight text-ink">{SCHOOL_NAME}</h1>
        </div>
        <div className="ml-auto flex items-center gap-5 xl:gap-8">
          <ConnectionStatus />
          <SchoolClock />
          <Button size="sm" onClick={() => settingsOpenStore.set(true)} aria-haspopup="dialog">
            <PixelIcon name="gear" size={14} />
            Réglages
          </Button>
        </div>
      </div>
    </header>
  );
}
