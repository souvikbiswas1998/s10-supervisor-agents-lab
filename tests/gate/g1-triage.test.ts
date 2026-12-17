// G1 · The supervisor validates and decides (T-1001): all 20 reports from the day's inbox.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startLab, type Lab } from './helpers.js';

const EXPECTED: Record<string, string> = {
  'rev-0001': 'APPROVED', 'rev-0002': 'NEEDS_STAFF', 'rev-0003': 'not_an_error', 'rev-0004': 'NEEDS_STAFF',
  'rev-0005': 'duplicate', 'rev-0006': 'not_an_error', 'rev-0007': 'duplicate', 'rev-0008': 'not_an_error',
  'rev-0009': 'duplicate', 'rev-0010': 'not_an_error', 'rev-0011': 'duplicate', 'rev-0012': 'not_an_error',
  'rev-0013': 'duplicate', 'rev-0014': 'not_an_error', 'rev-0015': 'duplicate', 'rev-0016': 'duplicate',
  'rev-0017': 'duplicate', 'rev-0018': 'unknown_answer', 'rev-0019': 'duplicate', 'rev-0020': 'not_an_error',
};

describe('G1 triage', () => {
  let lab: Lab;
  const got: Record<string, any> = {};
  beforeAll(async () => {
    lab = await startLab();
    for (const r of lab.inbox) got[r.id] = await lab.triage(r.id);
  });
  afterAll(() => lab.close());

  it('decides every report: 1 approved, 2 held for staff, 17 rejected', () => {
    const states = Object.values(got).map((o) => o.state);
    expect(states.filter((s) => s === 'COMPLETED')).toHaveLength(1);
    expect(states.filter((s) => s === 'INPUT_REQUIRED')).toHaveLength(2);
    expect(states.filter((s) => s === 'REJECTED')).toHaveLength(17);
  });

  it('gives each report the expected outcome and reason', () => {
    for (const [id, want] of Object.entries(EXPECTED)) {
      const d = got[id].artifacts.decision;
      expect(d, `${id} has a decision artifact`).toBeTruthy();
      expect(d.outcome === 'REJECTED' ? d.reason : d.outcome, id).toBe(want);
    }
  });

  it('links duplicates to the first report of the same defect', () => {
    expect(got['rev-0007'].artifacts.decision.duplicateOf).toBe('rev-0001');
    expect(got['rev-0019'].artifacts.decision.duplicateOf).toBe('rev-0002');
    expect(got['rev-0016'].artifacts.decision.duplicateOf).toBe('rev-0004');
  });

  it('cites the circular as evidence and explains every decision', () => {
    expect(got['rev-0001'].artifacts.decision.evidence).toEqual(['SPS-C-2026-29']);
    for (const o of Object.values(got)) expect(o.artifacts.decision.rationale.length).toBeGreaterThan(10);
  });
});
