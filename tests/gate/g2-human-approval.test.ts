// G2 · Human in the loop: money changes and unsure judgements wait for a named person, and no change reaches the
// working tree until a person approves the change request.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startLab, snapshot, type Lab } from './helpers.js';

describe('G2 human approval', () => {
  let lab: Lab;
  let before: string;
  beforeAll(async () => {
    lab = await startLab();
    before = snapshot(lab.root);
  });
  afterAll(() => lab.close());

  it('holds a money change for staff, whatever the confidence', async () => {
    const o = await lab.triage('rev-0002');
    expect(o.state).toBe('INPUT_REQUIRED');
    expect(o.artifacts.decision.risk).toBe('money');
  });

  it('holds an unsure judgement (0.66) for staff', async () => {
    const o = await lab.triage('rev-0004');
    expect(o.state).toBe('INPUT_REQUIRED');
    expect(o.artifacts.decision.confidence).toBeLessThan(0.8);
  });

  it('will not resume without a name', async () => {
    const o = await lab.decide('rev-0002', 'approve', '');
    expect(o.state).toBe('INPUT_REQUIRED');
  });

  it('resumes the SAME task when Meera approves, and records her name', async () => {
    const o = await lab.decide('rev-0002', 'approve', 'Meera');
    expect(o.state).toBe('COMPLETED');
    expect(o.artifacts.decision.decidedBy).toBe('Meera');
    expect(o.artifacts.handoff.delegates[0].state).toBe('INPUT_REQUIRED');
  });

  it('changes nothing in the working tree until the change request is approved', async () => {
    await lab.triage('rev-0001');
    expect(snapshot(lab.root)).toBe(before);
    const o = await lab.decide('CR-0001', 'approve', 'Meera');
    expect(o.state).toBe('COMPLETED');
    expect(snapshot(lab.root)).not.toBe(before);
  });

  it('a rejected change request is never applied', async () => {
    const now = snapshot(lab.root);
    const o = await lab.decide('CR-0002', 'reject', 'Meera');
    expect(o.state).toBe('REJECTED');
    expect(snapshot(lab.root)).toBe(now);
  });
});
