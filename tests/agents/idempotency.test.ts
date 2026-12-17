// T-1004: retries replay the first answer; one change request per defect.
import { cpSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ask } from '../../src/a2a/client.js';
import { startAgents, stopAgents, type RunningAgent } from '../../src/factory/create.js';
import { loadSpecs } from '../../src/factory/spec.js';
import { REPO_ROOT } from '../../src/runtime/paths.js';
import inbox from '../../data/reports/inbox.json' with { type: 'json' };

describe('idempotency', () => {
  let root: string;
  let agents: Map<string, RunningAgent>;
  beforeAll(async () => {
    root = mkdtempSync(join(tmpdir(), 's10-idem-'));
    for (const p of ['data', 'agents', 'package.json']) cpSync(join(REPO_ROOT, p), join(root, p), { recursive: true });
    agents = await startAgents(loadSpecs(root), { paths: { root, runs: join(root, '.runs') }, randomPorts: true });
  });
  afterAll(async () => { await stopAgents(agents); rmSync(root, { recursive: true, force: true }); });

  it('replays the supervisor decision for a retried report', async () => {
    const url = agents.get('triage-supervisor')!.url;
    const first = await ask(url, { report: inbox[0] });
    const retry = await ask(url, { report: inbox[0] });
    expect(retry).toMatchObject({ state: 'MESSAGE', data: { replayOf: first.taskId } });
  });

  it('keeps one change request per defect', async () => {
    const d = (await ask(agents.get('triage-supervisor')!.url, { report: inbox[0] })).data.decision;
    const again = await ask(agents.get('fix-builder')!.url, { decision: d, report: inbox[0] });
    expect(again).toMatchObject({ state: 'MESSAGE', data: { replayOf: 'CR-0001' } });
    expect(readdirSync(join(root, '.runs', 'changes')).filter((f) => f.endsWith('.json'))).toHaveLength(1);
  });
});
