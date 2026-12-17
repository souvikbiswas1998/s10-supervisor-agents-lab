// Small builders for A2A v1.0 objects (the official @a2a-js/sdk types), so agent code reads like the protocol:
// a task, a status, an artifact, a message. Parts carry JSON for programs (data) or words for people (text).
import { randomUUID } from 'node:crypto';
import { Role, TaskState, taskStateToJSON, type Message, type Part, type Task } from '@a2a-js/sdk';
import { AgentEvent } from '@a2a-js/sdk/server';

export const dataPart = (value: object): Part => ({ content: { $case: 'data', value }, metadata: undefined, filename: '', mediaType: 'application/json' });
export const textPart = (value: string): Part => ({ content: { $case: 'text', value }, metadata: undefined, filename: '', mediaType: 'text/plain' });

export function readData<T = any>(parts: Part[] | undefined): T | undefined {
  return (parts ?? []).find((p) => p.content?.$case === 'data')?.content?.value as T | undefined;
}
export function readText(parts: Part[] | undefined): string {
  return (parts ?? []).filter((p) => p.content?.$case === 'text').map((p) => p.content!.value as string).join(' ');
}

/** A message from a client (or another agent acting as a client). Pass taskId and contextId to resume a paused task. */
export function userMessage(data: object, opts: { taskId?: string; contextId?: string; traceId?: string } = {}): Message {
  return {
    messageId: randomUUID(), role: Role.ROLE_USER, parts: [dataPart(data)],
    taskId: opts.taskId ?? '', contextId: opts.contextId ?? '', extensions: [],
    metadata: opts.traceId ? { traceId: opts.traceId } : {}, referenceTaskIds: [],
  };
}

export function agentMessage(text: string, data?: object, ids: { taskId?: string; contextId?: string } = {}): Message {
  return {
    messageId: randomUUID(), role: Role.ROLE_AGENT, parts: data ? [textPart(text), dataPart(data)] : [textPart(text)],
    taskId: ids.taskId ?? '', contextId: ids.contextId ?? '', extensions: [], metadata: {}, referenceTaskIds: [],
  };
}

export function newTask(taskId: string, contextId: string, first: Message): Task {
  return {
    id: taskId, contextId, artifacts: [], history: [first], metadata: first.metadata ?? {},
    status: { state: TaskState.TASK_STATE_SUBMITTED, timestamp: new Date().toISOString(), message: undefined },
  };
}

export const ev = {
  task: (task: Task) => AgentEvent.task(task),
  status: (taskId: string, contextId: string, state: TaskState, text = '') =>
    AgentEvent.statusUpdate({
      taskId, contextId, metadata: {},
      status: { state, timestamp: new Date().toISOString(), message: text ? agentMessage(text, undefined, { taskId, contextId }) : undefined },
    }),
  artifact: (taskId: string, contextId: string, name: string, value: object) =>
    AgentEvent.artifactUpdate({
      taskId, contextId, lastChunk: true, append: false, metadata: undefined,
      artifact: { artifactId: randomUUID(), name, description: '', parts: [dataPart(value)], metadata: undefined, extensions: [] },
    }),
  message: (text: string, data?: object) => AgentEvent.message(agentMessage(text, data)),
};

export const stateName = (s: TaskState) => taskStateToJSON(s).replace('TASK_STATE_', '');
export { TaskState };
