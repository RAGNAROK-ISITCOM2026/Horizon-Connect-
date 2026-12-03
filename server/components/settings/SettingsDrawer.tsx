"use client";
// The settings drawer: a native modal <dialog> (focus trap, Échap and the backdrop for free), sliding in
// from the right. Opening it fetches the saved settings fresh; if that fails it starts from the live
// snapshot's copy, which the backend sends with every event.
import { useEffect, useRef, useState } from "react";
import type { Settings } from "@/lib/contract";
import { loadSettings } from "@/lib/client/api";
import { snapshotStore } from "@/lib/client/live";
import { settingsOpenStore } from "@/lib/client/uiState";
import { useStore } from "@/lib/client/store";
import { Waiting } from "@/components/ui/Panel";
import { PixelIcon } from "@/components/ui/Technical";
import { SettingsForm } from "@/components/settings/SettingsForm";

interface Loaded {
  readonly settings: Settings;
  /** Re-keys the form: a fresh open or a successful save starts from the stored values. */
  readonly version: number;
  readonly notice: string | null;
}

function useLoadedSettings(isOpen: boolean): [Loaded | null, (settings: Settings) => void] {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  useEffect(() => {
    if (!isOpen) return;
    let isCurrent = true;
    void loadSettings().then((fresh) => {
      const settings = fresh ?? snapshotStore.get()?.settings ?? null;
      if (isCurrent && settings) setLoaded((previous) => ({ settings, version: (previous?.version ?? 0) + 1, notice: null }));
    });
    return () => {
      isCurrent = false;
    };
  }, [isOpen]);
  const onSaved = (settings: Settings): void =>
    setLoaded((previous) => ({ settings, version: (previous?.version ?? 0) + 1, notice: "Réglages enregistrés. Le tableau de bord les applique dès le prochain relevé." }));
  return [isOpen ? loaded : null, onSaved];
}

export function SettingsDrawer() {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const isOpen = useStore(settingsOpenStore);
  const [loaded, onSaved] = useLoadedSettings(isOpen);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) dialog.showModal();
    if (!isOpen && dialog.open) dialog.close();
  }, [isOpen]);

  const close = (): void => settingsOpenStore.set(false);
  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="reglages-titre"
      onClose={close}
      onClick={(event) => {
        // A click on the backdrop lands on the <dialog> itself: close, like Échap.
        if (event.target === event.currentTarget) close();
      }}
      className="drawer fixed inset-y-0 left-auto right-0 m-0 h-dvh max-h-dvh w-[min(560px,100vw)] max-w-none overflow-y-auto border-l border-rule-strong bg-night-1 p-0 text-ink"
    >
      <div className="flex min-h-full flex-col px-6 pt-6">
        <header className="mb-6 flex items-start justify-between gap-4">
          <div>
            <p className="label-mono">Réglages</p>
            <h2 id="reglages-titre" className="mt-1 text-[1.375rem] font-medium leading-tight">Personnaliser le serveur</h2>
            <p className="mt-1 text-[0.8125rem] text-ink-3">{"Prix, heure de l'école, seuils d'alerte et estimation de la puissance."}</p>
          </div>
          <button type="button" onClick={close} className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-white/20 text-ink-2 transition-colors hover:border-white/50 hover:text-ink" aria-label="Fermer les réglages">
            <PixelIcon name="close" size={11} />
          </button>
        </header>
        {loaded ? (
          <SettingsForm key={loaded.version} settings={loaded.settings} onSaved={onSaved} onCancel={close} notice={loaded.notice} />
        ) : (
          <Waiting label="Chargement des réglages…" />
        )}
      </div>
    </dialog>
  );
}
