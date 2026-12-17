// npm run gate: the session's checkpoint. Runs the seven checks in tests/gate and prints one line each.
// Protected: Claude Code may not edit this file or tests/gate (see .claude/settings.json and package.json).
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { REPO_ROOT } from '../src/runtime/paths.js';

const CHECKS: [string, string, string][] = [
  ['g1-triage', 'G1 Supervisor validates and decides all 20 reports', 'T-1001'],
  ['g2-human-approval', 'G2 People approve money, unsure calls and every change', 'T-1001/T-1002'],
  ['g3-guardrails', 'G3 Guardrails block out-of-lane and oversized changes', 'T-1003'],
  ['g4-idempotency', 'G4 Retries replay; one change request per defect', 'T-1004'],
  ['g5-trace', 'G5 One trace follows a report across agents', 'T-1002'],
  ['g6-factory', 'G6 Every agent from a spec; notifier from a template', 'T-1005'],
  ['g7-eval', 'G7 Eval green after approvals (14/14, 0 stale)', 'all'],
];

const out = join(REPO_ROOT, '.runs', 'gate.json');
mkdirSync(join(REPO_ROOT, '.runs'), { recursive: true });
spawnSync('npx', ['vitest', 'run', '--config', 'vitest.gate.config.ts', '--reporter=json', `--outputFile=${out}`], { cwd: REPO_ROOT, stdio: 'ignore' });
let report: { testResults: { name: string; assertionResults: { status: string; title: string; failureMessages: string[] }[]; message?: string }[] };
try {
  report = JSON.parse(readFileSync(out, 'utf8'));
} catch {
  console.log('✗ The gate did not run. Try: npx vitest run --config vitest.gate.config.ts');
  process.exit(1);
}

const quiet = process.argv.includes('--quiet');
let passed = 0;
console.log('Agent gate · Session 10\n');
for (const [file, label, task] of CHECKS) {
  const r = report.testResults.find((t) => t.name.includes(`${file}.test.ts`));
  const tests = r?.assertionResults ?? [];
  const bad = tests.filter((t) => t.status !== 'passed');
  const ok = !!r && tests.length > 0 && bad.length === 0;
  if (ok) passed++;
  console.log(`${ok ? '✓' : '✗'} ${label}${ok ? '' : `   (${task})`}`);
  if (!ok && !quiet) {
    for (const t of bad.slice(0, 3)) console.log(`    · ${t.title}: ${(t.failureMessages[0] ?? '').split('\n')[0]?.slice(0, 160)}`);
    if (!tests.length && r?.message) console.log(`    · ${r.message.split('\n')[0]?.slice(0, 160)}`);
  }
}
console.log(`\n${passed}/${CHECKS.length} checks`);
if (passed === CHECKS.length) console.log('✓ AGENT GATE PASSED');
else { console.log('✗ AGENT GATE NOT PASSED'); process.exit(1); }
