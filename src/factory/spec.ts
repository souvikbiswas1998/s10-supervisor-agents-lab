// Agent Factory, part 1: the spec. An agent is DATA first (agents/<id>.agent.yaml), checked by this schema,
// filled in from a template (agents/templates/<name>.yaml), then built and started by create.ts.
// Templates carry the safe defaults; a spec only says what is different about this agent.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';
import { z } from 'zod';

export const Guardrails = z.object({
  allowedPaths: z.array(z.string()).min(1), // the only files an autonomous change may touch
  maxFiles: z.number().int().positive(),
  maxChangedLines: z.number().int().positive(),
  requireEval: z.boolean(),
  applyNeedsHuman: z.literal(true), // the factory refuses any builder that applies changes on its own
}).strict();
export type Guardrails = z.infer<typeof Guardrails>;

export const Policy = z.object({
  autoApproveAt: z.number().min(0).max(1), // judge confidence needed to approve without a person
  humanApprovalFor: z.array(z.enum(['money', 'eligibility', 'dates', 'process'])), // risks a person always decides
}).strict();
export type Policy = z.infer<typeof Policy>;

export const AgentSpec = z.object({
  id: z.string().regex(/^[a-z][a-z0-9-]+$/),
  template: z.string(),
  kind: z.enum(['reviewer', 'builder', 'notifier']),
  name: z.string(),
  description: z.string(),
  version: z.string().regex(/^\d+\.\d+\.\d+$/),
  port: z.number().int().min(1024).max(65535),
  executor: z.string(), // key in src/factory/registry.ts
  model: z.enum(['scripted', 'openrouter']),
  skill: z.object({
    id: z.string(),
    name: z.string(),
    description: z.string(),
    tags: z.array(z.string()).default([]),
    examples: z.array(z.string()).default([]),
  }).strict(),
  delegates: z.array(z.string()).default([]), // agents this one hands approved work to (over A2A)
  notify: z.array(z.string()).default([]), // agents told about every final decision (over A2A)
  policy: Policy.optional(),
  guardrails: Guardrails.optional(),
}).strict();
export type AgentSpec = z.infer<typeof AgentSpec>;

export const AGENTS_DIR = 'agents';

type Plain = Record<string, unknown>;
const isObj = (v: unknown): v is Plain => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Template first, spec on top. Objects merge key by key; lists and values in the spec replace the template's. */
export function merge(base: Plain, over: Plain): Plain {
  const out: Plain = { ...base };
  for (const [k, v] of Object.entries(over)) out[k] = isObj(v) && isObj(base[k]) ? merge(base[k] as Plain, v) : v;
  return out;
}

export function readTemplate(root: string, name: string): Plain {
  const file = join(root, AGENTS_DIR, 'templates', `${name}.yaml`);
  if (!existsSync(file)) throw new Error(`Unknown template "${name}" (no ${AGENTS_DIR}/templates/${name}.yaml)`);
  return parse(readFileSync(file, 'utf8')) as Plain;
}

/** Reads one spec, applies its template, and checks the result. Throws with the file name and the problem. */
export function loadSpec(root: string, file: string): AgentSpec {
  const raw = parse(readFileSync(join(root, AGENTS_DIR, file), 'utf8')) as Plain;
  const template = typeof raw.template === 'string' ? raw.template : '';
  const full = merge(template ? readTemplate(root, template) : {}, raw);
  const parsed = AgentSpec.safeParse(full);
  if (!parsed.success) {
    const why = parsed.error.issues.map((i) => `${i.path.join('.') || '(spec)'}: ${i.message}`).join('; ');
    throw new Error(`${AGENTS_DIR}/${file}: ${why}`);
  }
  const spec = parsed.data;
  if (`${spec.id}.agent.yaml` !== file) throw new Error(`${AGENTS_DIR}/${file}: id "${spec.id}" must match the file name`);
  if (spec.kind === 'builder' && !spec.guardrails) throw new Error(`${AGENTS_DIR}/${file}: a builder needs guardrails`);
  if (spec.kind === 'reviewer' && !spec.policy) throw new Error(`${AGENTS_DIR}/${file}: a reviewer needs a policy`);
  return spec;
}

/** Every agents/*.agent.yaml, checked one by one and then together (unique ports, known delegates). */
export function loadSpecs(root: string): AgentSpec[] {
  const files = readdirSync(join(root, AGENTS_DIR)).filter((f) => f.endsWith('.agent.yaml')).sort();
  const specs = files.map((f) => loadSpec(root, f));
  const ids = new Set(specs.map((s) => s.id));
  const ports = new Map<number, string>();
  for (const s of specs) {
    const clash = ports.get(s.port);
    if (clash) throw new Error(`${s.id} and ${clash} both use port ${s.port}`);
    ports.set(s.port, s.id);
    for (const d of [...s.delegates, ...s.notify]) if (!ids.has(d)) throw new Error(`${s.id} names "${d}", but there is no agents/${d}.agent.yaml`);
  }
  return specs;
}
