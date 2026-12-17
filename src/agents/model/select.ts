// Picks the adapter: the spec says scripted or openrouter; MODEL=openrouter in the shell overrides it for a run.
import type { AgentSpec } from '../../factory/spec.js';
import { OpenRouterDrafter, OpenRouterJudge } from './openrouter.js';
import type { Drafter, Judge } from './ports.js';
import { ScriptedDrafter, ScriptedJudge } from './scripted.js';

const useOpenRouter = (spec: AgentSpec) => (process.env.MODEL ?? spec.model) === 'openrouter';

export const judgeFor = (spec: AgentSpec): Judge => (useOpenRouter(spec) ? new OpenRouterJudge() : new ScriptedJudge());
export const drafterFor = (spec: AgentSpec): Drafter => (useOpenRouter(spec) ? new OpenRouterDrafter() : new ScriptedDrafter());
