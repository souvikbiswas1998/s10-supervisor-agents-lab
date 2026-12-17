// G4 · Idempotency (T-1004): a retried report gets the first decision back, and a defect gets one change request,
// however many times it arrives (retries, two supervisors, a crashed client).
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ask } from '../../src/a2a/client.js';
import { startLab, type Lab } from './helpers.js';

describe('G4 idempotency', () => {
  let lab: Lab;
  beforeAll(async () => { lab = await startLab(); });
  afterAll(() => lab.close());

  it('the same report twice: one task, and the retry replays its decision', async () => {
    const first = await lab.triage('rev-0001');
    const again = await lab.triage('rev-0001');
    expect(first.state).toBe('COMPLETED');
    expect(again.state).toBe('MESSAGE');
    expect(again.data.replayOf).toBe(first.taskId);
    expect(again.data.decision.outcome).toBe('APPROVED');
  });

  it('the same approved defect sent to the Fix Builder twice: one change request', async () => {
    const d = (await lab.triage('rev-0001')).data.decision;
    const report = lab.inbox[0];
    const direct = await ask(lab.url('fix-builder'), { decision: d, report });
    expect(direct.state).toBe('MESSAGE');
    expect(direct.data.replayOf).toBe('CR-0001');
    expect(readdirSync(join(lab.runs, 'changes')).filter((f) => f.endsWith('.json'))).toEqual(['CR-0001.json']);
  });

  it('a duplicate report is linked, not fixed again', async () => {
    const o = await lab.triage('rev-0007');
    expect(o.artifacts.decision.reason).toBe('duplicate');
    expect(readdirSync(join(lab.runs, 'changes')).filter((f) => f.endsWith('.json'))).toHaveLength(1);
  });
});
