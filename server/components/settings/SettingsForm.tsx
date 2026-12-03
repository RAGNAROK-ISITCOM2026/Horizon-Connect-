"use client";
// The settings form: inputs as typed text, checked on submit, then PUT. While saving, every input and the
// buttons are disabled (no double submit). A 400 shows the backend's French message as is; a success
// re-keys the form on the saved settings, so the new tariff appears in the history at once.
import { useState, type FormEvent } from "react";
import type { Settings } from "@/lib/contract";
import { saveSettings } from "@/lib/client/api";
import { formFromSettings, formToUpdate, hasChanges, type FormErrors, type FormField, type SettingsFormState } from "@/lib/client/settingsForm";
import { Button } from "@/components/ui/Button";
import { Led } from "@/components/ui/Panel";
import { PriceSection } from "@/components/settings/PriceSection";
import { AlertsSection, EstimateSection, TimeSection } from "@/components/settings/Sections";

export interface SettingsFormProps {
  readonly settings: Settings;
  readonly onSaved: (settings: Settings) => void;
  readonly onCancel: () => void;
  /** Shown once after a successful save (the form is re-keyed, so it is passed in, not kept here). */
  readonly notice: string | null;
}

type Status = { readonly kind: "idle" } | { readonly kind: "saving" } | { readonly kind: "error"; readonly message: string } | { readonly kind: "info"; readonly message: string };

function Footer({ status, notice, onCancel }: { readonly status: Status; readonly notice: string | null; readonly onCancel: () => void }) {
  const isSaving = status.kind === "saving";
  const message = status.kind === "error" || status.kind === "info" ? status.message : status.kind === "idle" ? notice : null;
  return (
    <div className="sticky bottom-0 -mx-6 mt-auto border-t border-rule bg-night-1/95 px-6 py-4 backdrop-blur">
      <div role={status.kind === "error" ? "alert" : "status"} className="min-h-5">
        {message ? (
          <p className="mb-3 flex items-start gap-2 text-[0.8125rem] text-ink">
            <Led tone={status.kind === "error" ? "ink" : "on"} isBlinking={status.kind === "error"} size={7} className="mt-1.5" />
            {message}
          </p>
        ) : null}
      </div>
      <div className="flex items-center justify-end gap-3">
        <Button size="sm" onClick={onCancel} disabled={isSaving}>Fermer</Button>
        {/* The one signal-red action of the page. */}
        <Button type="submit" variant="action" size="md" disabled={isSaving} aria-busy={isSaving}>
          {isSaving ? "Enregistrement…" : "Enregistrer"}
        </Button>
      </div>
    </div>
  );
}

export function SettingsForm({ settings, onSaved, onCancel, notice }: SettingsFormProps) {
  const [form, setForm] = useState<SettingsFormState>(() => formFromSettings(settings));
  const [errors, setErrors] = useState<FormErrors>({});
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const isDisabled = status.kind === "saving";
  const set = (field: FormField, value: string): void => {
    setForm((previous) => ({ ...previous, [field]: value }));
    setErrors((previous) => (previous[field] ? { ...previous, [field]: undefined } : previous));
  };

  const onSubmit = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    const result = formToUpdate(form, settings);
    setErrors(result.errors);
    if (Object.values(result.errors).some(Boolean)) return setStatus({ kind: "error", message: "Corrigez les champs signalés avant d'enregistrer." });
    if (!hasChanges(result.update)) return setStatus({ kind: "info", message: "Rien n'a changé." });
    setStatus({ kind: "saving" });
    const saved = await saveSettings(result.update);
    if (saved.isSaved) return onSaved(saved.settings);
    setStatus({ kind: "error", message: saved.error });
  };

  const sections = { form, errors, set, isDisabled };
  return (
    <form onSubmit={(event) => void onSubmit(event)} noValidate className="flex min-h-full flex-col gap-6">
      <PriceSection settings={settings} value={form.price} error={errors.price} onChange={(value) => set("price", value)} isDisabled={isDisabled} />
      <TimeSection {...sections} />
      <AlertsSection {...sections} />
      <EstimateSection {...sections} />
      <Footer status={status} notice={notice} onCancel={onCancel} />
    </form>
  );
}
