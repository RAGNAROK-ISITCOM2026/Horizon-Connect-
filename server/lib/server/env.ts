// Environment, read and validated once. A missing or invalid required variable throws at boot with
// its name (CLAUDE.md §3.5: fail loudly at boot, never quietly at runtime). Documented in .env.example.

import { isValidTimeZone } from "@/lib/server/time";

export interface ServerEnv {
  readonly mqttUrl: string;
  readonly schoolTimezone: string;
  readonly initialPriceMicroEurosPerKwh: number;
  readonly dataDir: string;
}

/** Upper bound of any price, in µ€/kWh (10 €/kWh): far above any real tariff, catches a typo. */
export const MAX_PRICE_MICRO_EUROS_PER_KWH = 10_000_000;

type EnvSource = Readonly<Record<string, string | undefined>>;

function required(source: EnvSource, name: string): string {
  const value = source[name]?.trim();
  if (!value) {
    throw new Error(`Missing required environment variable ${name} (see .env.example; copy it to .env.local).`);
  }
  return value;
}

function parseMqttUrl(raw: string): string {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    // Fails CLOSED: rethrown as a boot error naming the variable.
    throw new Error(`MQTT_URL is not a valid URL: "${raw}" (expected e.g. mqtt://127.0.0.1:1883).`);
  }
  if (!["mqtt:", "mqtts:", "ws:", "wss:"].includes(url.protocol)) {
    throw new Error(`MQTT_URL must use mqtt://, mqtts://, ws:// or wss:// (got "${url.protocol}").`);
  }
  return raw;
}

function parsePrice(raw: string): number {
  const price = Number(raw);
  if (!Number.isInteger(price) || price < 0 || price > MAX_PRICE_MICRO_EUROS_PER_KWH) {
    throw new Error(
      `INITIAL_PRICE_MICRO_EUROS_PER_KWH must be an integer from 0 to ${MAX_PRICE_MICRO_EUROS_PER_KWH} (got "${raw}").`,
    );
  }
  return price;
}

/** Pure: parses an environment-like record. Exported for tests and for scripts/fake-agents.ts. */
export function parseEnv(source: EnvSource): ServerEnv {
  const schoolTimezone = required(source, "SCHOOL_TIMEZONE");
  if (!isValidTimeZone(schoolTimezone)) {
    throw new Error(`SCHOOL_TIMEZONE is not a valid IANA timezone: "${schoolTimezone}" (e.g. Africa/Tunis).`);
  }
  return {
    mqttUrl: parseMqttUrl(required(source, "MQTT_URL")),
    schoolTimezone,
    initialPriceMicroEurosPerKwh: parsePrice(required(source, "INITIAL_PRICE_MICRO_EUROS_PER_KWH")),
    dataDir: source.DATA_DIR?.trim() || "./data",
  };
}

let cached: ServerEnv | null = null;

export function getEnv(): ServerEnv {
  cached ??= parseEnv(process.env);
  return cached;
}
