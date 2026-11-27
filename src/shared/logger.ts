import "@/shared/server-only";

type Event = { requestId: string; route: string; code: string; durationMs: number };

export function logEvent(event: Event): void {
  const safe = {
    requestId: event.requestId.replace(/[^a-zA-Z0-9-]/g, "").slice(0, 64),
    route: event.route.replace(/[^a-zA-Z0-9/_{}-]/g, "").slice(0, 120),
    code: event.code.replace(/[^A-Z0-9_]/g, "").slice(0, 40),
    durationMs: Math.max(0, Math.round(event.durationMs)),
  };
  process.stdout.write(`${JSON.stringify(safe)}\n`);
}
