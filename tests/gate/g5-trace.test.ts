// G5 · Observability: one traceId (the report id) follows the work across every agent, with no resident text.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { readTrace } from '../../src/runtime/trace.js';
import { startLab, type Lab } from './helpers.js';

describe('G5 trace', () => {
  let lab: Lab;
  beforeAll(async () => {
    lab = await startLab();
    await lab.triage('rev-0001');
    await lab.triage('rev-0003');
  });
  afterAll(() => lab.close());

  it('follows rev-0001 from the supervisor to the Fix Builder', () => {
    const t = readTrace(lab.runs, 'rev-0001');
    const agents = new Set(t.map((e) => e.agent));
    expect(agents.has('triage-supervisor')).toBe(true);
    expect(agents.has('fix-builder')).toBe(true);
    const states = t.filter((e) => e.event === 'status').map((e) => `${e.agent}:${e.state}`);
    expect(states).toContain('triage-supervisor:COMPLETED');
    expect(states).toContain('fix-builder:INPUT_REQUIRED');
    expect(t.filter((e) => e.event === 'guardrail').length).toBeGreaterThanOrEqual(2);
  });

  it('records the decision for a rejected report too', () => {
    expect(readTrace(lab.runs, 'rev-0003').some((e) => e.event === 'decision' && e.state === 'REJECTED')).toBe(true);
  });

  it('never writes what a resident typed into the trace', () => {
    const raw = readFileSync(join(lab.runs, 'trace.jsonl'), 'utf8');
    for (const r of lab.inbox.slice(0, 3)) expect(raw).not.toContain(r.question);
  });
});
