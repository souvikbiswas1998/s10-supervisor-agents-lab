// G7 · Outcome: after people approve the held reports and the three change requests, the eval is green: every
// regression case passes (with the new sample data), no answer is stale, every citation resolves.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { runEval } from '../../src/eval/run.js';
import { startLab, type Lab } from './helpers.js';

describe('G7 eval', () => {
  let lab: Lab;
  beforeAll(async () => { lab = await startLab(); });
  afterAll(() => lab.close());

  it('starts with 3 stale answers', () => {
    expect(runEval(lab.root).stale).toHaveLength(3);
  });

  it('ends green after the whole day is triaged and approved', async () => {
    for (const r of lab.inbox) await lab.triage(r.id);
    for (const k of ['rev-0002', 'rev-0004']) expect((await lab.decide(k, 'approve')).state).toBe('COMPLETED');
    // Approve in reverse order: each later change was built on an older tree and must be rebuilt, not copied over.
    for (const k of ['CR-0003', 'CR-0002', 'CR-0001']) expect((await lab.decide(k, 'approve')).state, k).toBe('COMPLETED');
    const r = runEval(lab.root);
    expect(r.stale).toEqual([]);
    expect(r.unresolved).toEqual([]);
    expect(`${r.passed}/${r.cases.length}`).toBe('14/14');
  });
});
