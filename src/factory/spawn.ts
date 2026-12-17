// npm run agents: reads every agents/*.agent.yaml and starts them all in this process. Ctrl+C stops them.
import { labPaths } from '../runtime/paths.js';
import { startAgents } from './create.js';
import { loadSpecs } from './spec.js';

const paths = labPaths();
const specs = loadSpecs(paths.root);
const running = await startAgents(specs);
console.log(`Agent Factory: ${running.size} agent(s) from agents/*.agent.yaml`);
for (const a of running.values()) {
  console.log(`  ✓ ${a.spec.name.padEnd(28)} ${a.url}  skill ${a.spec.skill.id}  (template ${a.spec.template})`);
}
console.log(`Run state and traces: ${paths.runs}\nCtrl+C to stop.`);
process.on('SIGINT', () => process.exit(0));
