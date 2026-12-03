import { describe, expect, test } from "bun:test";

import { telemetryTopic } from "@/lib/contract";
import { parseTelemetry } from "@/lib/server/telemetry-validation";
import { reading } from "@/lib/server/test-helpers";

const now = Date.parse("2026-12-03T10:00:00Z");
const topic = telemetryTopic("labo-a", "labo-a-pc1");
const parse = (payload: unknown, t = topic) => parseTelemetry(t, typeof payload === "string" ? payload : JSON.stringify(payload), now);

describe("parseTelemetry", () => {
  test("accepts a valid reading and normalises `at`", () => {
    const result = parse({ ...reading(now), at: "2026-12-03T11:00:00+01:00" });
    expect(result).toEqual({ ok: true, value: reading(now) });
  });

  test.each([
    ["not JSON", "{oops"],
    ["an array", [1, 2]],
    ["an unknown PC", { ...reading(now), pcId: "labo-z-pc9", roomId: "labo-z" }],
    ["a CPU above 100", { ...reading(now), cpuPercent: 120 }],
    ["fractional watts", { ...reading(now), watts: 12.5 }],
    ["watts while off", { ...reading(now), isOn: false, cpuPercent: null, tempC: null, watts: 40 }],
    ["a missing field", { ...reading(now), idleSeconds: undefined }],
    ["a bad date", { ...reading(now), at: "yesterday" }],
    ["a date in the future", reading(now + 5 * 60_000)],
  ])("rejects %s", (_, payload) => {
    expect(parse(payload).ok).toBe(false);
  });

  test("rejects a payload that does not match its topic", () => {
    expect(parse(reading(now), telemetryTopic("labo-a", "labo-a-pc2")).ok).toBe(false);
  });

  test("drops cpu/temp of an off PC", () => {
    const result = parse({ ...reading(now), isOn: false, watts: 0 });
    expect(result.ok && [result.value.cpuPercent, result.value.tempC]).toEqual([null, null]);
  });
});
