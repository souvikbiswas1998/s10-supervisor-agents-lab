// Agent Factory, part 3: build and start. Spec → card → executor (from the registry) → cross-cutting wrappers
// (tracing) → the SDK's request handler → an HTTP server. Every agent in the lab is made here, the same way.
import type { Server } from 'node:http';
import express from 'express';
import { AGENT_CARD_PATH, type AgentCard } from '@a2a-js/sdk';
import { DefaultRequestHandler, InMemoryTaskStore, type AgentExecutor, type ExecutionEventBus, type RequestContext } from '@a2a-js/sdk/server';
import { agentCardHandler, jsonRpcHandler, UserBuilder } from '@a2a-js/sdk/server/express';
import { stateName } from '../a2a/parts.js';
import { labPaths, type LabPaths } from '../runtime/paths.js';
import { trace } from '../runtime/trace.js';
import { buildCard } from './card.js';
import type { AgentContext } from './context.js';
import { executors } from './registry.js';
import type { AgentSpec } from './spec.js';

/** Observability for free: every state change and artifact any agent publishes is traced with the request's traceId. */
export function withTrace(spec: AgentSpec, runs: string, inner: AgentExecutor): AgentExecutor {
  return {
    cancelTask: (taskId, bus) => inner.cancelTask(taskId, bus),
    async execute(rc: RequestContext, bus: ExecutionEventBus) {
      const traceId = String((rc.userMessage.metadata as Record<string, unknown> | undefined)?.traceId ?? rc.taskId);
      const base = { traceId, agent: spec.id, taskId: rc.taskId };
      // A traced view of the bus. The SDK reuses one bus per task, so never patch the bus itself: a resumed task
      // would be wrapped twice and every event traced twice.
      const traced: ExecutionEventBus = Object.create(bus);
      traced.publish = (event: any) => {
        const v = event?.data;
        if (event?.kind === 'statusUpdate') trace(runs, { ...base, event: 'status', state: stateName(v.status.state) });
        else if (event?.kind === 'artifactUpdate') trace(runs, { ...base, event: 'artifact', detail: v.artifact.name });
        else if (event?.kind === 'message') trace(runs, { ...base, event: 'message' });
        return bus.publish(event);
      };
      trace(runs, { ...base, event: rc.task ? 'resume' : 'receive' });
      try {
        await inner.execute(rc, traced);
      } catch (err) {
        trace(runs, { ...base, event: 'error', detail: (err as Error).message });
        throw err;
      }
    },
  };
}

export interface RunningAgent { spec: AgentSpec; card: AgentCard; url: string; close(): Promise<void> }

export interface StartOptions {
  paths?: Partial<LabPaths>;
  randomPorts?: boolean; // tests: listen on free ports instead of the spec's
  host?: string;
}

/** Starts every spec. Peers find each other through the factory, so a test can run the lab on any ports. */
export async function startAgents(specs: AgentSpec[], opts: StartOptions = {}): Promise<Map<string, RunningAgent>> {
  const paths = labPaths(opts.paths);
  const host = opts.host ?? 'localhost';
  const urls = new Map<string, string>();
  const running = new Map<string, RunningAgent>();
  for (const spec of specs) {
    const make = executors[spec.executor];
    if (!make) throw new Error(`${spec.id}: no executor "${spec.executor}" in src/factory/registry.ts`);
    const ctx: AgentContext = {
      spec,
      paths,
      peerUrl: (id) => {
        const url = urls.get(id) ?? process.env[`AGENT_URL_${id.toUpperCase().replace(/-/g, '_')}`];
        if (!url) throw new Error(`${spec.id} has no URL for agent "${id}"`);
        return url;
      },
    };
    const app = express();
    const server: Server = await new Promise((ok) => { const s = app.listen(opts.randomPorts ? 0 : spec.port, () => ok(s)); });
    const port = (server.address() as { port: number }).port;
    const url = `http://${host}:${port}`;
    const card = buildCard(spec, `${url}/`);
    const handler = new DefaultRequestHandler(card, new InMemoryTaskStore(), withTrace(spec, paths.runs, make(ctx)));
    app.use(`/${AGENT_CARD_PATH}`, agentCardHandler({ agentCardProvider: handler }));
    app.use(jsonRpcHandler({ requestHandler: handler, userBuilder: UserBuilder.noAuthentication }));
    urls.set(spec.id, url);
    running.set(spec.id, {
      spec, card, url,
      close: () => new Promise<void>((ok) => { server.closeAllConnections?.(); server.close(() => ok()); }),
    });
  }
  return running;
}

export async function stopAgents(running: Map<string, RunningAgent>) {
  await Promise.all([...running.values()].map((a) => a.close()));
}
