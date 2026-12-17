// Guardrails on autonomous changes (T-1003). The Fix Builder may draft anything; these checks decide whether the
// draft becomes a change request a person can approve (READY) or stops here (BLOCKED). Every check is reported.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Check } from '../../shared/contract.js';
import type { Guardrails } from '../../factory/spec.js';
import { runEval } from '../../eval/run.js';
import type { Sandboxed } from './sandbox.js';

/** Files no agent may change, from package.json "lab.protected" (the same list Claude Code is denied). */
export function protectedPaths(root: string): string[] {
  const file = join(root, 'package.json');
  if (!existsSync(file)) return [];
  return (JSON.parse(readFileSync(file, 'utf8')) as { lab?: { protected?: string[] } }).lab?.protected ?? [];
}

/** A fingerprint of the working tree's copy of some files, to prove nothing was written there before approval. */
export function fingerprint(root: string, files: string[]): string {
  const h = createHash('sha256');
  for (const f of [...files].sort()) h.update(f).update(existsSync(join(root, f)) ? readFileSync(join(root, f)) : 'absent');
  return h.digest('hex');
}

export function checkChange(g: Guardrails, sb: Sandboxed, faqId: string, opts: { root: string; before: string }): Check[] {
  const checks: Check[] = [];
  const add = (id: string, ok: boolean, detail: string) => checks.push({ id, ok, detail });

  add('draft-applies', sb.problems.length === 0, sb.problems.join('; ') || 'every proposed edit found its text');
  // TODO T-1003: allowed-paths (exact match with g.allowedPaths), protected-files (protectedPaths(opts.root)),
  // max-files, max-lines; then, only if those pass and g.requireEval: citations-resolve, eval, fresh (runEval(sb.dir)).
  void [g, faqId, runEval];
  add('working-tree-untouched', fingerprint(opts.root, sb.files) === opts.before, 'nothing written outside the sandbox before approval');
  return checks;
}
