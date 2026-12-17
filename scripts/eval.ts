// npm run eval: the regression set against the approved answers, plus answers a newer circular made stale.
import { runEval } from '../src/eval/run.js';
import { paths } from './lib.js';

const r = runEval(paths.root);
for (const c of r.cases.filter((x) => !x.ok)) console.log(`  ✗ ${c.id}: ${c.why}`);
console.log(`Regression: ${r.passed}/${r.cases.length} pass`);
console.log(`Stale answers: ${r.stale.length}${r.stale.length ? ` · ${r.stale.join(', ')}` : ''}`);
if (r.unresolved.length) console.log(`Unresolved citations: ${r.unresolved.join(', ')}`);
const ok = r.passed === r.cases.length && r.stale.length === 0 && r.unresolved.length === 0;
console.log(ok ? '✓ EVAL GREEN' : '✗ EVAL NOT GREEN');
process.exit(ok ? 0 : 1);
