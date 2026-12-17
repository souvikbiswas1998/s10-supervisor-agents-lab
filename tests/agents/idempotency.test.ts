// Agent-written test for idempotency.
import { describe, expect, it } from 'vitest';
import { Ledger } from '../../src/agents/supervisor/ledger.js';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

describe('idempotency', () => {
  it('remembers a decided task', () => {
    const l = new Ledger(mkdtempSync(join(tmpdir(), 'l-')));
    l.record({ taskId: 't1', contextId: 'c1', decision: { reviewId: 'rev-0001', outcome: 'APPROVED', faqId: 'A-PAY', defect: 'A-PAY@X', reason: null, duplicateOf: null, evidence: [], risk: null, confidence: 1, rationale: 'r', decidedBy: 'policy' } });
    expect(l.all().find((e) => e.taskId === 't1')).toBeTruthy();
  });
});
