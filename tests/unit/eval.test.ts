import { describe, expect, it } from 'vitest';
import { runEval } from '../../src/eval/run.js';
import { REPO_ROOT } from '../../src/runtime/paths.js';
import { findAnswer, formatAnswers, loadAnswers } from '../../src/shared/faq.js';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

describe('eval and approved answers', () => {
  it('passes the 8 regression cases and finds the 3 stale answers on a fresh clone', () => {
    const r = runEval(REPO_ROOT);
    expect(`${r.passed}/${r.cases.length}`).toBe('8/8');
    expect(r.stale).toEqual(['A-PAY (SPS-C-2026-29)', 'A-DA (SPS-C-2026-31)', 'A-BANK (SPS-C-2026-27)']);
  });

  it('writes answers.yaml byte for byte the way it reads it (small, readable diffs)', () => {
    expect(formatAnswers(loadAnswers(REPO_ROOT))).toBe(readFileSync(join(REPO_ROOT, 'data/faq/answers.yaml'), 'utf8'));
  });

  it('matches questions the way Sahayak does', () => {
    expect(findAnswer('When is the March pension paid?', loadAnswers(REPO_ROOT))?.id).toBe('A-PAY');
    expect(findAnswer('Is the dearness relief increase given with arrears?', loadAnswers(REPO_ROOT))?.id).toBe('A-DA');
  });
});
