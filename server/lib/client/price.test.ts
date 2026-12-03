import { describe, expect, test } from "bun:test";
import { parsePriceToMicroEuros } from "@/lib/client/price";
import { costMicroEuros, formatEuros, formatKwh, formatPricePerKwh, formatSince } from "@/lib/client/format";

const micro = (input: string): number | string => {
  const result = parsePriceToMicroEuros(input);
  return result.isValid ? result.microEurosPerKwh : result.error;
};

describe("parsePriceToMicroEuros", () => {
  test("reads comma and dot decimals exactly, without float error", () => {
    expect(micro("0,25")).toBe(250_000);
    expect(micro("0.2516")).toBe(251_600);
    expect(micro("0.29")).toBe(290_000);
    expect(micro("1")).toBe(1_000_000);
    expect(micro("0,000001")).toBe(1);
  });

  test("tolerates spaces and a trailing euro sign", () => {
    expect(micro(" 0,25 € ")).toBe(250_000);
    expect(micro("0,25€/kWh")).toBe(250_000);
  });

  test("refuses what cannot be stored or read", () => {
    expect(typeof micro("")).toBe("string");
    expect(typeof micro("abc")).toBe("string");
    expect(typeof micro("-0,25")).toBe("string");
    expect(typeof micro("0,1234567")).toBe("string");
    expect(typeof micro("0")).toBe("string");
    expect(typeof micro("1,2,3")).toBe("string");
    expect(typeof micro("250")).toBe("string");
  });
});

describe("money and energy formatting", () => {
  test("euros are built from integer cents, rounded half up", () => {
    expect(formatEuros(250_000)).toBe("0,25");
    expect(formatEuros(4_995)).toBe("0,00");
    expect(formatEuros(5_000)).toBe("0,01");
    expect(formatEuros(1_234_560_000)).toBe("1 234,56");
  });

  test("prices keep their significant decimals", () => {
    expect(formatPricePerKwh(250_000)).toBe("0,25");
    expect(formatPricePerKwh(251_600)).toBe("0,2516");
    expect(formatPricePerKwh(1_000_000)).toBe("1,00");
  });

  test("cost of energy is an integer", () => {
    expect(costMicroEuros(1_000, 250_000)).toBe(250_000);
    expect(costMicroEuros(1, 251_600)).toBe(252);
  });

  test("kWh in French", () => {
    expect(formatKwh(3_200)).toBe("3,20");
    expect(formatKwh(12_345)).toBe("12,3");
  });

  test("relative time", () => {
    const now = "2026-12-03T10:00:00.000Z";
    expect(formatSince("2026-12-03T09:59:30.000Z", now)).toBe("à l'instant");
    expect(formatSince("2026-12-03T09:57:00.000Z", now)).toBe("il y a 3 min");
    expect(formatSince("2026-12-03T08:40:00.000Z", now)).toBe("il y a 1 h 20");
  });
});
