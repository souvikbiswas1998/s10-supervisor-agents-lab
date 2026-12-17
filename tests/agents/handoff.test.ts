// T-1002: the supervisor hands an approved report to the Fix Builder over A2A.
import { cpSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ask } from '../../src/a2a/client.js';
import { startAgents, stopAgents, type RunningAgent } from '../../src/factory/create.js';
import { loadSpecs } from '../../src/factory/spec.js';
import { REPO_ROOT } from '../../src/runtime/paths.js';
import inbox from '../../data/reports/inbox.json' with { type: 'json' };

describe('handoff', () => {
  let root: string;
  let agents: Map<string, RunningAgent>;
  beforeAll(async () => {
    root = mkdtempSync(join(tmpdir(), 's10-handoff-'));
    for (const p of ['data', 'agents', 'package.json']) cpSync(join(REPO_ROOT, p), join(root, p), { recursive: true });
    agents = await startAgents(loadSpecs(root), { paths: { root, runs: join(root, '.runs') }, randomPorts: true });
  });
  afterAll(async () => { await stopAgents(agents); rmSync(root, { recursive: true, force: true }); });

  it('rev-0001 is approved and the Fix Builder answers with CR-0001, waiting for a person', async () => {
    const o = await ask(agents.get('triage-supervisor')!.url, { report: inbox[0] }, { traceId: 'rev-0001' });
    expect(o.state).toBe('COMPLETED');
    expect(o.artifacts.handoff.delegates).toEqual([
      expect.objectContaining({ agent: 'fix-builder', state: 'INPUT_REQUIRED', changeRequest: 'CR-0001' }),
    ]);
  });

  it('a rejected report is not handed over', async () => {
    const o = await ask(agents.get('triage-supervisor')!.url, { report: inbox[2] }, { traceId: 'rev-0003' });
    expect(o.state).toBe('REJECTED');
    expect(o.artifacts.handoff).toBeUndefined();
  });
});
