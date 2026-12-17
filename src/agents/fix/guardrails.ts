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
  const outside = sb.files.filter((f) => !g.allowedPaths.includes(f));
  add('allowed-paths', outside.length === 0, outside.length ? `outside the allowlist: ${outside.join(', ')}` : `${sb.files.length} file(s), all on the allowlist`);
  const prot = sb.files.filter((f) => protectedPaths(opts.root).includes(f));
  add('protected-files', prot.length === 0, prot.length ? `protected: ${prot.join(', ')}` : 'no protected file touched');
  add('max-files', sb.files.length <= g.maxFiles, `${sb.files.length} of at most ${g.maxFiles}`);
  const lines = sb.added + sb.removed;
  add('max-lines', lines <= g.maxChangedLines, `${lines} changed line(s) (+${sb.added} −${sb.removed}) of at most ${g.maxChangedLines}`);

  // Only run the eval on a change that stayed inside its lane: a blocked draft never gets "tested into" readiness.
  const inLane = checks.every((c) => c.ok);
  if (g.requireEval && inLane) {
    const r = runEval(sb.dir);
    const failed = r.cases.filter((c) => !c.ok);
    add('citations-resolve', r.unresolved.length === 0, r.unresolved.join(', ') || 'every cited source exists');
    add('eval', failed.length === 0, failed.length ? failed.map((c) => `${c.id}: ${c.why}`).join('; ') : `${r.passed}/${r.cases.length} regression cases pass`);
    const stillStale = r.stale.filter((s) => s.startsWith(`${faqId} `));
    add('fresh', stillStale.length === 0, stillStale.length ? `still stale: ${stillStale.join(', ')}` : `${faqId} now cites its newest circular`);
  }
  add('working-tree-untouched', fingerprint(opts.root, sb.files) === opts.before, 'nothing written outside the sandbox before approval');
  return checks;
}
