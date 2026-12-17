// npm run approve -- rev-0002 --by Meera     a person answers a paused supervisor task (same task resumes)
// npm run approve -- CR-0001 --by Meera      a person applies a READY change request
// npm run reject  -- CR-0001 --by Meera      discard it (the working tree is never touched)
// npm run approve                            list what is waiting for a person
import { ask } from '../src/a2a/client.js';
import { getPaused, listPaused } from '../src/runtime/paused.js';
import { agentUrl, argValue, paths } from './lib.js';

const decision = process.argv[2] as 'approve' | 'reject';
const key = process.argv[3]?.startsWith('--') ? undefined : process.argv[3];
const by = argValue('--by');

if (!key) {
  const waiting = listPaused(paths.runs);
  if (waiting.length === 0) console.log('Nothing is waiting for a person.');
  for (const p of waiting) console.log(`${p.key.padEnd(9)} ${p.agent.padEnd(18)} ${p.summary}`);
  if (waiting.length) console.log(`\nnpm run approve -- <id> --by <your name>   ·   npm run reject -- <id> --by <your name>`);
  process.exit(0);
}
if (!by) {
  console.log(`Who is deciding? Accountability needs a name: npm run ${decision} -- ${key} --by Meera`);
  process.exit(1);
}
const p = getPaused(paths.runs, key);
if (!p) {
  console.log(`${key} is not waiting for a person. Run npm run approve with no id to see what is.`);
  process.exit(1);
}
const out = await ask(agentUrl(p.agent), { decision, by }, { taskId: p.taskId, contextId: p.contextId, traceId: key.startsWith('rev-') ? key : undefined }, (l) => console.log(`  ${l}`));
const fix = out.artifacts.handoff?.delegates?.[0];
console.log(`${key}: ${out.state} (same task ${p.taskId.slice(0, 8)})${fix ? ` → ${fix.agent}: ${fix.changeRequest ?? ''} ${fix.state}` : ''}`);
