"use client";
// The admin page. It holds no data itself: <LiveFeed/> starts the stream and the history polling, and each
// panel subscribes to the slice it shows, so a stream event re-renders only what changed — never this
// layout. DOM order is the reading order: figures, map and its detail, then each history panel beside its
// side panel, then the consumers.
import { useEffect } from "react";
import { startLiveFeed } from "@/lib/client/live";
import { startHistoryPolling } from "@/lib/client/api";
import { TopBar } from "@/components/top/TopBar";
import { BrokerBanner } from "@/components/top/BrokerBanner";
import { KpiStrip } from "@/components/kpi/KpiStrip";
import { SchoolMap } from "@/components/map/SchoolMap";
import { SidePanel } from "@/components/side/SidePanel";
import { PowerChart } from "@/components/charts/PowerChart";
import { CpuHeatmap } from "@/components/charts/CpuHeatmap";
import { AlertsFeed } from "@/components/alerts/AlertsFeed";
import { TemperaturePanel } from "@/components/temp/TemperaturePanel";
import { TopConsumers } from "@/components/consumers/TopConsumers";
import { SettingsDrawer } from "@/components/settings/SettingsDrawer";

function LiveFeed() {
  useEffect(() => {
    const stopLive = startLiveFeed();
    const stopHistory = startHistoryPolling();
    return () => {
      stopLive();
      stopHistory();
    };
  }, []);
  return null;
}

function Footer() {
  return (
    <footer className="shell flex flex-wrap items-center justify-between gap-3 py-8 text-[0.75rem] text-ink-3">
      <p className="label-mono">Ragnarok · serveur de l&apos;école</p>
      <p>Puissances et énergies estimées d&apos;après la charge des processeurs (pas encore de wattmètre). Heures de l&apos;école.</p>
    </footer>
  );
}

export function Dashboard() {
  return (
    <>
      <LiveFeed />
      {/* The LED wall behind everything: off dots, with a faint cyan breath from the top like a lit room. */}
      <div aria-hidden="true" className="dot-grid pointer-events-none fixed inset-0 -z-10" />
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 bg-[radial-gradient(ellipse_80%_50%_at_50%_-10%,rgb(143_216_255/0.07),transparent_70%)]" />
      <TopBar />
      <BrokerBanner />
      <main id="contenu" className="shell flex flex-col gap-5 pt-6">
        <KpiStrip />
        <div className="grid gap-5 xl:grid-cols-12">
          <div className="min-w-0 xl:col-span-8">
            <SchoolMap />
          </div>
          <div className="min-w-0 xl:col-span-4">
            <SidePanel />
          </div>
          {/* Rows pair a wide history panel with a side panel of about the same height, so no column
              runs on alone; the consumers close the page across the full width. */}
          <div className="min-w-0 xl:col-span-8">
            <PowerChart />
          </div>
          <div className="min-w-0 xl:col-span-4">
            <AlertsFeed />
          </div>
          <div className="min-w-0 xl:col-span-8">
            <CpuHeatmap />
          </div>
          <div className="min-w-0 xl:col-span-4">
            <TemperaturePanel />
          </div>
          <div className="min-w-0 xl:col-span-12">
            <TopConsumers />
          </div>
        </div>
      </main>
      <Footer />
      <SettingsDrawer />
    </>
  );
}
