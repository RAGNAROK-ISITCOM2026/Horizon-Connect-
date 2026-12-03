// GET /api/snapshot -> Snapshot (lib/contract.ts). Live data: never prerendered nor cached.

import { connection } from "next/server";

import { isBrokerConnected, startSubscriber } from "@/lib/mqtt/subscriber";
import { buildSnapshot } from "@/lib/server/snapshot";

export async function GET(): Promise<Response> {
  // With cacheComponents, `dynamic`/`runtime` exports are not allowed; connection() is what keeps a
  // handler out of build-time prerendering.
  await connection();
  startSubscriber();
  return Response.json(buildSnapshot(Date.now(), isBrokerConnected()), { headers: { "Cache-Control": "no-store" } });
}
