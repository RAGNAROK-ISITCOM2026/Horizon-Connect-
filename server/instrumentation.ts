// Next.js calls register() once when a server instance starts, before it serves requests: the MQTT
// subscriber connects here, so telemetry is recorded even before the dashboard is first opened.
// Route handlers also call startSubscriber() (idempotent) in case this ran in another module instance.

export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  // `next build` evaluates the app without serving it: no broker connection, no env requirement then.
  if (process.env.NEXT_PHASE === "phase-production-build") return;
  const { startSubscriber } = await import("@/lib/mqtt/subscriber");
  startSubscriber();
}
