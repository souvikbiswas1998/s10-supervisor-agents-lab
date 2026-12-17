import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildCitation, buildSamples } from '../../src/agents/fix/evidence.js';
import { buildInSandbox } from '../../src/agents/fix/sandbox.js';
import { REPO_ROOT } from '../../src/runtime/paths.js';
import { loadCirculars } from '../../src/shared/circulars.js';

describe('Fix Builder pieces', () => {
  const c = loadCirculars(REPO_ROOT).find((x) => x.id === 'SPS-C-2026-29')!;

  it('builds a citation and two sample cases from a circular', () => {
    expect(buildCitation(c)).toMatchObject({ id: 'SPS-C-2026-29', updated: '2026-11-20' });
    expect(buildSamples(c, 'A-PAY').map((s) => s.id)).toEqual(['SPS-C-2026-29-Q1', 'SPS-C-2026-29-Q2']);
  });

  it('applies a proposal in a sandbox and leaves the repo alone', () => {
    const before = readFileSync(join(REPO_ROOT, 'data/faq/answers.yaml'), 'utf8');
    const dir = join(mkdtempSync(join(tmpdir(), 's10-sb-')), 'CR-0001');
    const edits = [{ path: 'data/faq/answers.yaml', find: c.changes[0]!.find, replace: c.changes[0]!.replace }];
    const sb = buildInSandbox(REPO_ROOT, dir, { faqId: 'A-PAY', citation: buildCitation(c), samples: buildSamples(c, 'A-PAY'), edits });
    expect(sb.problems).toEqual([]);
    expect(sb.files).toEqual(['data/eval/regression.yaml', 'data/faq/answers.yaml', 'data/faq/sources.yaml']);
    expect(sb.patch).toContain('+    Pensions are paid on the last working day of each month, including March.');
    expect(readFileSync(join(REPO_ROOT, 'data/faq/answers.yaml'), 'utf8')).toBe(before);
  });
});
