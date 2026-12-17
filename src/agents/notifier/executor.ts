// The Resident Notifier agent (T-1005, made from the notifier template). Turns a final decision into the short
// notice a resident sees on their report's status page. Ids and outcomes only: it never sees resident data.
import type { AgentExecutor, ExecutionEventBus, RequestContext } from '@a2a-js/sdk/server';
import { ev, newTask, readData, TaskState } from '../../a2a/parts.js';
import type { AgentContext } from '../../factory/context.js';
import { Decision, Notice } from '../../shared/contract.js';

const TEXT: Record<string, string> = {
  APPROVED: 'Thank you. You were right: we are correcting this answer, and a member of staff will check the correction.',
  duplicate: 'Thank you. Others reported the same problem, and we are already correcting it.',
  not_an_error: 'Thank you. We checked this answer against the latest guidance and it is correct.',
  unknown_answer: 'Thank you. This answer is no longer used by Sahayak. Please ask your question again.',
  invalid: 'Thank you. We could not read this report. Please use Report a problem again.',
};

export function notifierExecutor(_ctx: AgentContext): AgentExecutor {
  return {
    cancelTask: async () => {},
    async execute(rc: RequestContext, bus: ExecutionEventBus) {
      const { taskId, contextId } = rc;
      bus.publish(ev.task(newTask(taskId, contextId, rc.userMessage)));
      const parsed = Decision.safeParse(readData<any>(rc.userMessage.parts)?.decision);
      if (!parsed.success) {
        bus.publish(ev.status(taskId, contextId, TaskState.TASK_STATE_REJECTED, 'Send {"decision": <a Decision>}.'));
        return;
      }
      const d = parsed.data;
      const key = d.outcome === 'APPROVED' ? 'APPROVED' : (d.reason ?? 'not_an_error');
      const notice = Notice.parse({ reviewId: d.reviewId, outcome: d.outcome, text: TEXT[key] ?? TEXT.not_an_error! });
      bus.publish(ev.artifact(taskId, contextId, 'notice', notice));
      bus.publish(ev.status(taskId, contextId, TaskState.TASK_STATE_COMPLETED, `Notice ready for ${d.reviewId}.`));
    },
  };
}
