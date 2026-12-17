// Where the lab reads and writes. LAB_ROOT is the repo (the "working tree" a change request is applied to);
// RUNS_DIR holds run state: the ledger, change requests, sandboxes and the trace. Tests point both at temp folders.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

export const REPO_ROOT = resolve(import.meta.dirname, '../..');

export interface LabPaths { root: string; runs: string }

export function labPaths(over: Partial<LabPaths> = {}): LabPaths {
  const root = over.root ?? process.env.LAB_ROOT ?? REPO_ROOT;
  return { root, runs: over.runs ?? process.env.RUNS_DIR ?? join(root, '.runs') };
}

export function readJson<T>(file: string, fallback: T): T {
  return existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as T) : fallback;
}

export function writeJson(file: string, value: unknown) {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`);
}
