// GET /api/stream: Server-Sent Events. One "snapshot" event at once, then every STREAM_EVERY_MS, plus a
// comment line now and then so proxies keep an idle connection open. Stops when the client leaves.

import { connection } from "next/server";

import { STREAM_EVENT, STREAM_EVERY_MS } from "@/lib/contract";
import { isBrokerConnected, startSubscriber } from "@/lib/mqtt/subscriber";
import { buildSnapshot } from "@/lib/server/snapshot";

const KEEP_ALIVE_EVERY_MS = 15_000;
const encoder = new TextEncoder();

function snapshotEvent(): Uint8Array {
  const data = JSON.stringify(buildSnapshot(Date.now(), isBrokerConnected()));
  return encoder.encode(`event: ${STREAM_EVENT}\ndata: ${data}\n\n`);
}

export async function GET(request: Request): Promise<Response> {
  await connection();
  startSubscriber();
  const timers: ReturnType<typeof setInterval>[] = [];
  const stop = (): void => timers.forEach(clearInterval);

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const send = (chunk: Uint8Array): void => {
        try {
          controller.enqueue(chunk);
        } catch {
          // Fails OPEN for the server: the stream is already closed (client gone), so just stop.
          stop();
        }
      };
      send(snapshotEvent());
      timers.push(setInterval(() => send(snapshotEvent()), STREAM_EVERY_MS));
      timers.push(setInterval(() => send(encoder.encode(": keep-alive\n\n")), KEEP_ALIVE_EVERY_MS));
      request.signal.addEventListener("abort", () => {
        stop();
        try {
          controller.close();
        } catch {
          // Fails OPEN: already closed by the runtime; nothing left to release.
        }
      });
    },
    cancel: stop,
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
