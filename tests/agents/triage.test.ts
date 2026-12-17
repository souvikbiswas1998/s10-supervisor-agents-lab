// T-1001: the supervisor's rules, tested without A2A.
import { describe, expect, it } from 'vitest';
import { triage, type World } from '../../src/agents/supervisor/triage.js';
import { ScriptedJudge } from '../../src/agents/model/scripted.js';
import { REPO_ROOT } from '../../src/runtime/paths.js';
import { loadCirculars } from '../../src/shared/circulars.js';
import { loadAnswers, loadSources } from '../../src/shared/faq.js';
import inbox from '../../data/reports/inbox.json' with { type: 'json' };

const world: World = { answers: loadAnswers(REPO_ROOT), sources: loadSources(REPO_ROOT), circulars: loadCirculars(REPO_ROOT) };
const policy = { autoApproveAt: 0.8, humanApprovalFor: ['money', 'eligibility'] as ('money' | 'eligibility')[] };
const none = () => undefined;
const report = (id: string) => inbox.find((r) => r.id === id)!;

describe('triage', () => {
  it('approves a dates change the judge is sure about', async () => {
    const d = await triage(report('rev-0001'), world, none, policy, new ScriptedJudge());
    expect(d).toMatchObject({ outcome: 'APPROVED', defect: 'A-PAY@SPS-C-2026-29', decidedBy: 'policy' });
  });

  it('holds a money change for staff even at 0.99', async () => {
    const sure = { judge: async () => ({ verdict: 'supported' as const, confidence: 0.99, rationale: 'sure' }) };
    const d = await triage(report('rev-0002'), world, none, policy, sure);
    expect(d.outcome).toBe('NEEDS_STAFF');
  });

  it('rejects when no newer circular changes the answer', async () => {
    expect((await triage(report('rev-0006'), world, none, policy, new ScriptedJudge())).reason).toBe('not_an_error');
  });

  it('rejects an answer that is not in the approved set', async () => {
    expect((await triage(report('rev-0018'), world, none, policy, new ScriptedJudge())).reason).toBe('unknown_answer');
  });

  it('links a second report about the same defect', async () => {
    const d = await triage(report('rev-0007'), world, () => 'rev-0001', policy, new ScriptedJudge());
    expect(d).toMatchObject({ reason: 'duplicate', duplicateOf: 'rev-0001' });
  });

  it('rejects a malformed report instead of guessing', async () => {
    expect((await triage({ id: 'rev-9999' }, world, none, policy, new ScriptedJudge())).reason).toBe('invalid');
  });
});
