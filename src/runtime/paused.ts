// Tasks waiting for a person (.runs/paused.json): key (rev-0002 or CR-0001) → which agent and task to resume.
// Any A2A client can resume a paused task with its taskId and contextId: here, npm run approve or npm run reject.
import { join } from 'node:path';
import { readJson, writeJson } from './paths.js';

export interface Paused { key: string; agent: string; taskId: string; contextId: string; summary: string; at: string }

const file = (runs: string) => join(runs, 'paused.json');

export function listPaused(runs: string): Paused[] { return Object.values(readJson<Record<string, Paused>>(file(runs), {})); }
export function getPaused(runs: string, key: string): Paused | undefined { return readJson<Record<string, Paused>>(file(runs), {})[key]; }

export function setPaused(runs: string, p: Omit<Paused, 'at'>) {
  const all = readJson<Record<string, Paused>>(file(runs), {});
  all[p.key] = { ...p, at: new Date().toISOString() };
  writeJson(file(runs), all);
}

export function clearPaused(runs: string, key: string) {
  const all = readJson<Record<string, Paused>>(file(runs), {});
  delete all[key];
  writeJson(file(runs), all);
}
