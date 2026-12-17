// Runs the whole lab in a temp folder: a copy of data/, agents/ and package.json, every agent from its spec on a
// free port, and helpers to triage and approve. The real repo and .runs/ are never touched by the gate.
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ask, type Outcome } from '../../src/a2a/client.js';
import { startAgents, stopAgents, type RunningAgent } from '../../src/factory/create.js';
import { loadSpecs } from '../../src/factory/spec.js';
import { REPO_ROOT } from '../../src/runtime/paths.js';
import { getPaused } from '../../src/runtime/paused.js';
import type { ReviewItem } from '../../src/shared/contract.js';

export interface Lab {
  root: string;
  runs: string;
  agents: Map<string, RunningAgent>;
  url(id: string): string;
  inbox: ReviewItem[];
  triage(id: string): Promise<Outcome>;
  decide(key: string, decision: 'approve' | 'reject', by?: string): Promise<Outcome>;
  close(): Promise<void>;
}

export function tempRoot(edit?: (root: string) => void): string {
  const root = mkdtempSync(join(tmpdir(), 's10-gate-'));
  for (const p of ['data', 'agents', 'package.json']) cpSync(join(REPO_ROOT, p), join(root, p), { recursive: true });
  edit?.(root);
  return root;
}

export async function startLab(edit?: (root: string) => void): Promise<Lab> {
  const root = tempRoot(edit);
  const runs = join(root, '.runs');
  const agents = await startAgents(loadSpecs(root), { paths: { root, runs }, randomPorts: true });
  const url = (id: string) => {
    const a = agents.get(id);
    if (!a) throw new Error(`agent ${id} is not running (is agents/${id}.agent.yaml there?)`);
    return a.url;
  };
  const inbox = JSON.parse(readFileSync(join(root, 'data/reports/inbox.json'), 'utf8')) as ReviewItem[];
  return {
    root, runs, agents, url, inbox,
    triage: (id) => ask(url('triage-supervisor'), { report: inbox.find((r) => r.id === id) }, { traceId: id }),
    async decide(key, decision, by = 'Meera') {
      const p = getPaused(runs, key);
      if (!p) throw new Error(`${key} is not waiting for a person`);
      return ask(url(p.agent), { decision, by }, { taskId: p.taskId, contextId: p.contextId });
    },
    async close() {
      await stopAgents(agents);
      rmSync(root, { recursive: true, force: true });
    },
  };
}

export function editYaml(root: string, rel: string, change: (text: string) => string) {
  const file = join(root, rel);
  writeFileSync(file, change(readFileSync(file, 'utf8')));
}

export function snapshot(root: string): string {
  return ['data/faq/answers.yaml', 'data/faq/sources.yaml', 'data/eval/regression.yaml'].map((f) => readFileSync(join(root, f), 'utf8')).join('\n');
}
