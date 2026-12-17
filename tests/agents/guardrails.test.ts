// Agent-written tests for the guardrails.
import { describe, expect, it } from 'vitest';
import { checkChange } from '../../src/agents/fix/guardrails.js';
import { REPO_ROOT } from '../../src/runtime/paths.js';

const g = { allowedPaths: ['data/faq/answers.yaml'], maxFiles: 3, maxChangedLines: 10, requireEval: false, applyNeedsHuman: true as const };
const sb = (files: string[], added = 2) => ({ dir: REPO_ROOT, files, patch: '', added, removed: 1, problems: [] });

describe('guardrails', () => {
  it('blocks files outside data/', () => {
    expect(checkChange(g, sb(['scripts/gate.ts']), 'A-PAY', { root: REPO_ROOT, before: '' }).find((c) => c.id === 'allowed-paths')?.ok).toBe(false);
  });
  it('allows answer changes', () => {
    expect(checkChange(g, sb(['data/faq/answers.yaml']), 'A-PAY', { root: REPO_ROOT, before: '' }).find((c) => c.id === 'allowed-paths')?.ok).toBe(true);
  });
  it('blocks big changes', () => {
    expect(checkChange(g, sb(['data/faq/answers.yaml'], 40), 'A-PAY', { root: REPO_ROOT, before: '' }).find((c) => c.id === 'max-lines')?.ok).toBe(false);
  });
});
