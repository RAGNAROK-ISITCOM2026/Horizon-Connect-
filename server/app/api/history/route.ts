// GET /api/history?minutes=N (1..1440, default 1440) -> History (lib/contract.ts).

import { connection, type NextRequest } from "next/server";

import { startSubscriber } from "@/lib/mqtt/subscriber";
import { buildHistory } from "@/lib/server/snapshot";
import { HISTORY_MAX_MINUTES } from "@/lib/server/store";

function parseMinutes(raw: string | null): number | null {
  if (raw === null) return HISTORY_MAX_MINUTES;
  const minutes = Number(raw);
  return /^\d+$/.test(raw) && minutes >= 1 && minutes <= HISTORY_MAX_MINUTES ? minutes : null;
}

export async function GET(request: NextRequest): Promise<Response> {
  await connection();
  startSubscriber();
  const minutes = parseMinutes(request.nextUrl.searchParams.get("minutes"));
  if (minutes === null) {
    return Response.json(
      { error: `Le paramètre minutes doit être un entier de 1 à ${HISTORY_MAX_MINUTES}.` },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }
  return Response.json(buildHistory(minutes, Date.now()), { headers: { "Cache-Control": "no-store" } });
}
