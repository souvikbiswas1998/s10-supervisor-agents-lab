// The A2A client side: read an Agent Card, send a message, follow the task until it ends or pauses.
// The CLIs use it, and so does the Triage Supervisor when it hands work to the Fix Builder (an agent can be a client).
import { ClientFactory, type Client } from '@a2a-js/sdk/client';
import type { Message } from '@a2a-js/sdk';
import { readData, readText, stateName, userMessage } from './parts.js';

export interface Peer { client: Client; name: string; url: string; skills: string[] }

export async function connect(url: string): Promise<Peer> {
  try {
    const client = await new ClientFactory().createFromUrl(url);
    const card = await client.getAgentCard();
    return { client, name: card.name, url, skills: card.skills.map((s) => s.id) };
  } catch (err) {
    throw new Error(`${url} is not answering (${(err as Error).message}). Is npm run agents running?`);
  }
}

export interface Outcome {
  state: string; // COMPLETED, REJECTED, FAILED, INPUT_REQUIRED, MESSAGE (a reply without a task) ...
  taskId: string;
  contextId: string;
  text: string;
  artifacts: Record<string, any>;
  data?: any; // the data part of a status message or a message reply
  states: string[]; // every state we saw, in order
}

// Terminal (it's over) or interrupted (it's waiting for a person): either way, stop reading the stream.
const STOP = new Set(['COMPLETED', 'FAILED', 'REJECTED', 'CANCELED', 'INPUT_REQUIRED', 'AUTH_REQUIRED']);

export async function send(peer: Peer, message: Message, onEvent?: (line: string) => void): Promise<Outcome> {
  const out: Outcome = { state: 'UNKNOWN', taskId: '', contextId: '', text: '', artifacts: {}, states: [] };
  const stream = peer.client.sendMessageStream({ tenant: '', message, configuration: undefined, metadata: {} });
  for await (const event of stream as AsyncIterable<any>) {
    const p = event.payload;
    if (p?.$case === 'task') {
      Object.assign(out, { taskId: p.value.id, contextId: p.value.contextId, state: stateName(p.value.status.state) });
      out.states.push(out.state);
    } else if (p?.$case === 'statusUpdate') {
      out.state = stateName(p.value.status.state);
      out.states.push(out.state);
      out.text = readText(p.value.status.message?.parts);
      onEvent?.(`${peer.name}: ${out.state}${out.text ? ` · ${out.text}` : ''}`);
      if (STOP.has(out.state)) break;
    } else if (p?.$case === 'artifactUpdate') {
      out.artifacts[p.value.artifact.name] = readData(p.value.artifact.parts);
      onEvent?.(`${peer.name}: artifact ${p.value.artifact.name}`);
    } else if (p?.$case === 'message') {
      Object.assign(out, { state: 'MESSAGE', text: readText(p.value.parts), data: readData(p.value.parts) });
      out.states.push('MESSAGE');
      onEvent?.(`${peer.name}: ${out.text}`);
    }
  }
  return out;
}

/** Connect, then send one JSON payload. */
export async function ask(url: string, data: object, opts: { taskId?: string; contextId?: string; traceId?: string } = {}, onEvent?: (l: string) => void) {
  const peer = await connect(url);
  return send(peer, userMessage(data, opts), onEvent);
}
