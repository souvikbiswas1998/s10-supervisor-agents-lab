// Observability: one JSON line per event, from every agent, joined by a traceId (the report id: rev-0001).
// npm run trace -- rev-0001 prints the whole journey across agents. Ids, states and counts only: no resident text.
import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export interface TraceEvent {
  at: string;
  traceId: string;
  agent: string;
  taskId: string;
  event: string; // task, status, artifact, message, decision, delegate, guardrail ...
  state?: string;
  detail?: string;
}

export function traceFile(runs: string) {
  return join(runs, 'trace.jsonl');
}

export function trace(runs: string, e: Omit<TraceEvent, 'at'>) {
  mkdirSync(runs, { recursive: true });
  appendFileSync(traceFile(runs), `${JSON.stringify({ at: new Date().toISOString(), ...e })}\n`);
}

export function readTrace(runs: string, traceId?: string): TraceEvent[] {
  const file = traceFile(runs);
  if (!existsSync(file)) return [];
  const all = readFileSync(file, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l) as TraceEvent);
  return traceId ? all.filter((e) => e.traceId === traceId) : all;
}
