// G6 · Agent Factory: every agent comes from a checked spec, its card is generated from that spec, unsafe specs are
// refused, and the Resident Notifier (T-1005) was made from the notifier template and is wired in by config.
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildCard } from '../../src/factory/card.js';
import { loadSpecs } from '../../src/factory/spec.js';
import { editYaml, startLab, tempRoot, type Lab } from './helpers.js';

describe('G6 factory', () => {
  let lab: Lab;
  beforeAll(async () => { lab = await startLab(); });
  afterAll(() => lab.close());

  it('runs three agents, each from a spec and a template', () => {
    const specs = loadSpecs(lab.root);
    expect(specs.map((s) => `${s.id}/${s.template}`).sort()).toEqual(['fix-builder/builder', 'resident-notifier/notifier', 'triage-supervisor/reviewer']);
  });

  it('serves the card the spec describes', async () => {
    for (const [id, a] of lab.agents) {
      const card = (await (await fetch(`${a.url}/.well-known/agent-card.json`)).json()) as { name: string; skills: { id: string }[] };
      const want = buildCard(a.spec, `${a.url}/`);
      expect(card.name, id).toBe(want.name);
      expect(card.skills[0]?.id, id).toBe(a.spec.skill.id);
    }
  });

  it('the supervisor notifies the Resident Notifier because its spec says so', async () => {
    expect(loadSpecs(lab.root).find((s) => s.id === 'triage-supervisor')?.notify).toContain('resident-notifier');
    const o = await lab.triage('rev-0003');
    expect(o.artifacts.notice).toMatchObject({ reviewId: 'rev-0003', outcome: 'REJECTED' });
    expect(o.artifacts.notice.text).not.toMatch(/\d{4}/); // no numbers that could identify anyone
  });

  it('refuses a builder that would apply changes without a person', () => {
    const root = tempRoot((r) => editYaml(r, 'agents/fix-builder.agent.yaml', (t) => `${t}  applyNeedsHuman: false\n`));
    expect(() => loadSpecs(root)).toThrow(/applyNeedsHuman/);
  });

  it('refuses a spec that names an agent that does not exist', () => {
    const root = tempRoot((r) => editYaml(r, 'agents/triage-supervisor.agent.yaml', (t) => t.replace('delegates: [fix-builder]', 'delegates: [fix-bilder]')));
    expect(() => loadSpecs(root)).toThrow(/fix-bilder/);
  });

  it('keeps template defaults the spec does not override', () => {
    const fix = loadSpecs(join(lab.root)).find((s) => s.id === 'fix-builder')!;
    expect(fix.guardrails).toMatchObject({ maxFiles: 3, maxChangedLines: 40, requireEval: true, applyNeedsHuman: true });
  });
});
