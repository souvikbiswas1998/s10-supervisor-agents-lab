// npm run trace -- rev-0001: one report's journey across every agent, in order (from .runs/trace.jsonl).
import { readTrace } from '../src/runtime/trace.js';
import { paths } from './lib.js';

const id = process.argv[2];
if (!id) {
  const ids = [...new Set(readTrace(paths.runs).map((e) => e.traceId))];
  console.log(ids.length ? `Traces: ${ids.join(' ')}\nnpm run trace -- <id>` : 'No traces yet. Run npm run triage first.');
  process.exit(0);
}
const events = readTrace(paths.runs, id);
if (events.length === 0) { console.log(`No trace for ${id}.`); process.exit(1); }
const t0 = Date.parse(events[0]!.at);
console.log(`Trace ${id}: ${events.length} events, ${new Set(events.map((e) => e.agent)).size} agent(s)`);
for (const e of events) {
  const ms = String(Date.parse(e.at) - t0).padStart(5);
  console.log(`  +${ms}ms  ${e.agent.padEnd(18)} ${(e.taskId || '').slice(0, 8).padEnd(8)}  ${e.event.padEnd(9)} ${e.state ?? ''} ${e.detail ?? ''}`.trimEnd());
}
