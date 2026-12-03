// Settings persistence: DATA_DIR/settings.json, the only copy of the price history. Kept in memory,
// read once at start, rewritten atomically (temp file + rename) on every accepted update.

import { readFileSync } from "node:fs";
import { mkdir, rename, writeFile } from "node:fs/promises";
import path from "node:path";

import type { Settings, SettingsUpdate } from "@/lib/contract";
import type { ServerEnv } from "@/lib/server/env";
import { applySettingsUpdate, defaultSettings, parseStoredSettings } from "@/lib/server/settings-validation";

export class SettingsSaveError extends Error {}

export type StoredSettings =
  | { readonly kind: "missing" }
  | { readonly kind: "ok"; readonly settings: Settings }
  | { readonly kind: "invalid"; readonly reason: string };

export function settingsFilePath(dataDir: string): string {
  return path.resolve(dataDir, "settings.json");
}

/** Reads and validates the file; never throws. Also used read-only by scripts/fake-agents.ts. */
export function readSettingsFile(filePath: string): StoredSettings {
  let text: string;
  try {
    text = readFileSync(filePath, "utf8");
  } catch (error) {
    // ENOENT is the first run; any other read error is reported as invalid so the caller blocks saves.
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return { kind: "missing" };
    return { kind: "invalid", reason: `cannot read: ${(error as Error).message}` };
  }
  try {
    const parsed = parseStoredSettings(JSON.parse(text));
    return parsed.ok ? { kind: "ok", settings: parsed.value } : { kind: "invalid", reason: parsed.error };
  } catch {
    // Fails CLOSED for this file: reported as invalid, never half-read.
    return { kind: "invalid", reason: "not valid JSON" };
  }
}

let writeCount = 0;

async function writeAtomically(filePath: string, settings: Settings): Promise<void> {
  await mkdir(path.dirname(filePath), { recursive: true });
  // Unique per write: two writes must never share (and steal) one temporary file.
  const temporary = `${filePath}.${process.pid}.${++writeCount}.tmp`;
  await writeFile(temporary, `${JSON.stringify(settings, null, 2)}\n`, "utf8");
  // rename() replaces the file in one step: a crash leaves the old or the new settings, never half.
  await rename(temporary, filePath);
}

export interface SettingsService {
  get(): Settings;
  /** Validated update in, saved settings out. Throws SettingsSaveError; then nothing changed. */
  update(update: SettingsUpdate, nowMs: number): Promise<Settings>;
}

export function createSettingsService(env: ServerEnv): SettingsService {
  const filePath = settingsFilePath(env.dataDir);
  const stored = readSettingsFile(filePath);
  let current = stored.kind === "ok" ? stored.settings : defaultSettings(env.schoolTimezone, env.initialPriceMicroEurosPerKwh);
  // An unreadable file may hold a price history: it must never be overwritten by defaults.
  const saveBlockedReason = stored.kind === "invalid" ? stored.reason : null;
  if (saveBlockedReason) {
    // Fails OPEN for reading (the dashboard keeps working on defaults) and CLOSED for saving.
    console.error(`[settings] ${filePath} is invalid (${saveBlockedReason}); using defaults, saving is disabled until it is fixed.`);
  }
  // Every write goes through this queue, the first-run one included: writes never interleave, and
  // two concurrent PUTs never both start from the same `current`.
  let queue: Promise<unknown> = Promise.resolve();
  if (stored.kind === "missing") {
    queue = writeAtomically(filePath, current).catch((error: Error) => {
      // Fails OPEN: the defaults stay in memory; the next accepted update retries the write.
      console.error(`[settings] could not create ${filePath}: ${error.message}`);
    });
  }

  async function save(update: SettingsUpdate, nowMs: number): Promise<Settings> {
    if (saveBlockedReason) {
      throw new SettingsSaveError(`Le fichier de réglages est illisible (${saveBlockedReason}) : corrigez-le ou supprimez-le.`);
    }
    const next = applySettingsUpdate(current, update, nowMs);
    try {
      await writeAtomically(filePath, next);
    } catch (error) {
      // Fails CLOSED: a price that is not on disk would be lost at restart, so the update is refused
      // and the in-memory settings stay as they were.
      console.error(`[settings] could not save ${filePath}: ${(error as Error).message}`);
      throw new SettingsSaveError("Les réglages n'ont pas pu être enregistrés sur le disque.");
    }
    current = next;
    return next;
  }

  return {
    get: () => current,
    update: (update, nowMs) => {
      const result = queue.then(() => save(update, nowMs));
      queue = result.catch(() => undefined);
      return result;
    },
  };
}
