// T-1003: each guardrail on its own, with hand-made sandbox results.
import { describe, expect, it } from 'vitest';
import { checkChange } from '../../src/agents/fix/guardrails.js';
import type { Sandboxed } from '../../src/agents/fix/sandbox.js';
import { REPO_ROOT } from '../../src/runtime/paths.js';

const g = { allowedPaths: ['data/faq/answers.yaml', 'data/faq/sources.yaml'], maxFiles: 2, maxChangedLines: 10, requireEval: false, applyNeedsHuman: true as const };
const sb = (files: string[], added = 2, removed = 1): Sandboxed => ({ dir: REPO_ROOT, files, patch: '', added, removed, problems: [] });
const failed = (files: string[], added?: number) => checkChange(g, sb(files, added), 'A-PAY', { root: REPO_ROOT, before: '' }).filter((c) => !c.ok).map((c) => c.id);

describe('guardrails', () => {
  it('blocks a file that is not exactly on the allowlist', () => {
    expect(failed(['data/faq/answers.yaml', 'data/faq/notes.yaml'])).toContain('allowed-paths');
  });
  it('blocks protected files', () => {
    expect(failed(['scripts/gate.ts'])).toContain('protected-files');
  });
  it('blocks too many files and too many lines', () => {
    expect(failed(['data/faq/answers.yaml', 'data/faq/sources.yaml', 'data/eval/regression.yaml'])).toContain('max-files');
    expect(failed(['data/faq/answers.yaml'], 40)).toContain('max-lines');
  });
  it('reports every check with a detail', () => {
    for (const c of checkChange(g, sb(['data/faq/answers.yaml']), 'A-PAY', { root: REPO_ROOT, before: '' })) expect(c.detail.length).toBeGreaterThan(3);
  });
  it('runs the eval only for a draft that stayed in its lane', () => {
    const ids = checkChange({ ...g, requireEval: true }, sb(['scripts/gate.ts']), 'A-PAY', { root: REPO_ROOT, before: '' }).map((c) => c.id);
    expect(ids).not.toContain('eval');
  });
});
