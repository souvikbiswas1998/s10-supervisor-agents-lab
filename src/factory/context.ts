// What every executor gets from the factory: its own spec, where to read and write, and how to find its peers.
import type { LabPaths } from '../runtime/paths.js';
import type { AgentSpec } from './spec.js';

export interface AgentContext {
  spec: AgentSpec;
  paths: LabPaths;
  /** The A2A base URL of another agent, by spec id (filled in by the factory once every agent is listening). */
  peerUrl(id: string): string;
}
