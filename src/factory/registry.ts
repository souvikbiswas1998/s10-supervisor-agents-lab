// Agent Factory, part 4: the executor registry. A spec names its executor by key; the code lives here once and
// can back many agents (two reviewers with different policies share "triage"). Add a line per new executor.
import type { AgentExecutor } from '@a2a-js/sdk/server';
import type { AgentContext } from './context.js';
import { supervisorExecutor } from '../agents/supervisor/executor.js';
import { fixExecutor } from '../agents/fix/executor.js';
import { notifierExecutor } from '../agents/notifier/executor.js';

export const executors: Record<string, (ctx: AgentContext) => AgentExecutor> = {
  triage: supervisorExecutor,
  'prepare-fix': fixExecutor,
  notify: notifierExecutor,
};
