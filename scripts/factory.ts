// The Agent Factory from the command line.
//   npm run factory -- list                      every spec, after its template is applied and checked
//   npm run factory -- card triage-supervisor    the Agent Card the factory generates from that spec
//   npm run factory -- new my-agent notifier     write agents/my-agent.agent.yaml from a template
import { existsSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildCard } from '../src/factory/card.js';
import { AGENTS_DIR, loadSpecs, readTemplate } from '../src/factory/spec.js';
import { executors } from '../src/factory/registry.js';
import { paths } from './lib.js';

const [cmd = 'list', id, template] = process.argv.slice(2);

if (cmd === 'list') {
  const specs = loadSpecs(paths.root);
  console.log(`${specs.length} agent spec(s), all valid:`);
  for (const s of specs) {
    const extra = s.kind === 'builder' ? `allowlist ${s.guardrails!.allowedPaths.length} files, ≤${s.guardrails!.maxChangedLines} lines` : s.kind === 'reviewer' ? `auto ≥ ${s.policy!.autoApproveAt}, people decide ${s.policy!.humanApprovalFor.join('+')}` : '';
    const wired = executors[s.executor] ? '✓' : '✗ no executor';
    console.log(`  ${s.id.padEnd(18)} ${s.template.padEnd(9)} :${s.port}  skill ${s.skill.id.padEnd(16)} ${wired} ${extra}${s.delegates.length ? ` → ${s.delegates.join(', ')}` : ''}${s.notify.length ? ` · notifies ${s.notify.join(', ')}` : ''}`);
  }
} else if (cmd === 'card') {
  const s = loadSpecs(paths.root).find((x) => x.id === id);
  if (!s) { console.log(`No agents/${id}.agent.yaml`); process.exit(1); }
  console.log(JSON.stringify(buildCard(s, `http://localhost:${s.port}/`), null, 2));
} else if (cmd === 'new') {
  const templates = readdirSync(join(paths.root, AGENTS_DIR, 'templates')).map((f) => f.replace('.yaml', ''));
  if (!id || !template || !templates.includes(template)) { console.log(`npm run factory -- new <id> <${templates.join('|')}>`); process.exit(1); }
  const file = join(paths.root, AGENTS_DIR, `${id}.agent.yaml`);
  if (existsSync(file)) { console.log(`${file} already exists`); process.exit(1); }
  const kind = readTemplate(paths.root, template).kind;
  const ports = loadSpecs(paths.root).map((s) => s.port);
  writeFileSync(file, `# Made with npm run factory -- new ${id} ${template}. Fill in the TODOs, then npm run factory -- list.
id: ${id}
template: ${template}
name: TODO a name people will read
description: TODO one sentence on what it does
port: ${Math.max(...ports) + 10}
executor: TODO a key in src/factory/registry.ts
skill:
  id: TODO-skill-id
  name: TODO
  description: TODO what to send it and what comes back
${kind === 'builder' ? 'guardrails:\n  allowedPaths: [TODO the only files it may change]\n' : ''}`);
  console.log(`✓ wrote agents/${id}.agent.yaml from the ${template} template`);
} else {
  console.log('npm run factory -- list | card <id> | new <id> <template>');
}
