// T-1005: the Resident Notifier, made from the notifier template.
import { describe, expect, it } from 'vitest';
import { loadSpecs } from '../../src/factory/spec.js';
import { executors } from '../../src/factory/registry.js';
import { REPO_ROOT } from '../../src/runtime/paths.js';

describe('Resident Notifier', () => {
  it('is a spec from the notifier template, with a registered executor', () => {
    const spec = loadSpecs(REPO_ROOT).find((s) => s.id === 'resident-notifier');
    expect(spec).toMatchObject({ template: 'notifier', kind: 'notifier', port: 4330, skill: { id: 'notify-resident' } });
    expect(executors[spec!.executor]).toBeTypeOf('function');
  });

  it('is on the supervisor\'s notify list', () => {
    expect(loadSpecs(REPO_ROOT).find((s) => s.id === 'triage-supervisor')?.notify).toEqual(['resident-notifier']);
  });
});
