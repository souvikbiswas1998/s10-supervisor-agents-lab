import { describe, expect, it } from 'vitest';
import { buildCard } from '../../src/factory/card.js';
import { merge, loadSpecs } from '../../src/factory/spec.js';
import { REPO_ROOT } from '../../src/runtime/paths.js';

describe('Agent Factory', () => {
  it('merges a template under a spec: objects key by key, lists replaced', () => {
    const t = { guardrails: { allowedPaths: ['none'], maxFiles: 3 }, model: 'scripted' };
    const s = { guardrails: { allowedPaths: ['a.yaml'] } };
    expect(merge(t, s)).toEqual({ guardrails: { allowedPaths: ['a.yaml'], maxFiles: 3 }, model: 'scripted' });
  });

  it('loads every spec in agents/ and checks it', () => {
    const specs = loadSpecs(REPO_ROOT);
    expect(specs.find((s) => s.id === 'triage-supervisor')?.policy?.autoApproveAt).toBe(0.8);
    expect(specs.find((s) => s.id === 'fix-builder')?.guardrails?.applyNeedsHuman).toBe(true);
  });

  it('generates the Agent Card from the spec', () => {
    const spec = loadSpecs(REPO_ROOT).find((s) => s.id === 'fix-builder')!;
    const card = buildCard(spec, 'http://localhost:4320/');
    expect(card.name).toBe('Sahayak Fix Builder');
    expect(card.skills[0]?.id).toBe('prepare-fix');
    expect(card.supportedInterfaces[0]).toMatchObject({ protocolBinding: 'JSONRPC', url: 'http://localhost:4320/' });
  });
});
