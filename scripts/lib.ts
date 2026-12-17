// Shared by the CLIs: where each agent listens (from its spec, or AGENT_URL_<ID> in the environment).
import { loadSpecs } from '../src/factory/spec.js';
import { labPaths } from '../src/runtime/paths.js';

export const paths = labPaths();

export function agentUrl(id: string): string {
  const env = process.env[`AGENT_URL_${id.toUpperCase().replace(/-/g, '_')}`];
  if (env) return env;
  const spec = loadSpecs(paths.root).find((s) => s.id === id);
  if (!spec) throw new Error(`No agents/${id}.agent.yaml`);
  return `http://localhost:${spec.port}`;
}

export function argValue(flag: string): string | undefined {
  const i = process.argv.indexOf(flag);
  return i >= 0 ? process.argv[i + 1] : undefined;
}
