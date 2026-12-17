// The Triage Supervisor agent (A2A skill triage-report). One report in; a decision out:
//   APPROVED    → COMPLETED, and the report is handed to the Fix Builder over A2A
//   REJECTED    → REJECTED (a decision, not an error: duplicate, not an error, unknown answer, invalid)
//   NEEDS_STAFF → INPUT_REQUIRED: the task pauses until a named person approves or rejects it (same task resumes)
import type { AgentExecutor, ExecutionEventBus, RequestContext } from '@a2a-js/sdk/server';
import { ask } from '../../a2a/client.js';
import { ev, newTask, readData, TaskState } from '../../a2a/parts.js';
import type { AgentContext } from '../../factory/context.js';
import { loadCirculars } from '../../shared/circulars.js';
import type { Decision, ReviewItem } from '../../shared/contract.js';
import { loadAnswers, loadSources } from '../../shared/faq.js';
import { trace } from '../../runtime/trace.js';
import { clearPaused, setPaused } from '../../runtime/paused.js';
import { judgeFor } from '../model/select.js';
import { Ledger } from './ledger.js';
import { triage } from './triage.js';

export function supervisorExecutor(ctx: AgentContext): AgentExecutor {
  const { spec, paths } = ctx;
  const ledger = new Ledger(paths.runs);
  const judge = judgeFor(spec);
  const policy = spec.policy!;

  // Hand an approved report to every delegate (the Fix Builder) and report what came back.
  async function delegate(d: Decision, report: ReviewItem) {
    const results = [];
    for (const id of spec.delegates) {
      trace(paths.runs, { traceId: d.reviewId, agent: spec.id, taskId: '', event: 'delegate', detail: id });
      try {
        const out = await ask(ctx.peerUrl(id), { decision: d, report }, { traceId: d.reviewId });
        results.push({ agent: id, taskId: out.taskId, state: out.state, changeRequest: out.artifacts.change_request?.id ?? out.data?.replayOf ?? null, text: out.text });
      } catch (err) {
        results.push({ agent: id, taskId: '', state: 'UNREACHABLE', changeRequest: null, text: (err as Error).message });
      }
    }
    return results;
  }

  // Tell the notify agents (T-1005) about a final decision. Never blocks the decision itself.
  async function notify(d: Decision) {
    const notices = [];
    for (const id of spec.notify) {
      try {
        const out = await ask(ctx.peerUrl(id), { decision: d }, { traceId: d.reviewId });
        if (out.artifacts.notice) notices.push(out.artifacts.notice);
      } catch (err) {
        trace(paths.runs, { traceId: d.reviewId, agent: spec.id, taskId: '', event: 'notify-failed', detail: (err as Error).message });
      }
    }
    return notices;
  }

  // Publish a final decision: artifacts, then the end state. Shared by first decisions and staff decisions.
  async function finish(bus: ExecutionEventBus, taskId: string, contextId: string, d: Decision, report: ReviewItem) {
    bus.publish(ev.artifact(taskId, contextId, 'decision', d));
    let handoff: unknown;
    if (d.outcome === 'APPROVED') {
      handoff = await delegate(d, report);
      bus.publish(ev.artifact(taskId, contextId, 'handoff', { delegates: handoff }));
    }
    const notices = await notify(d);
    if (notices.length) bus.publish(ev.artifact(taskId, contextId, 'notice', notices[0]!));
    ledger.record({ taskId, contextId, decision: d, handoff });
    if (d.outcome === 'APPROVED') {
      bus.publish(ev.status(taskId, contextId, TaskState.TASK_STATE_COMPLETED, `Approved by ${d.decidedBy}. Handed to ${spec.delegates.join(', ') || 'nobody'}.`));
    } else {
      bus.publish(ev.status(taskId, contextId, TaskState.TASK_STATE_REJECTED, `Rejected (${d.reason}${d.duplicateOf ? ` of ${d.duplicateOf}` : ''}) by ${d.decidedBy}.`));
    }
  }

  return {
    cancelTask: async () => {},
    async execute(rc: RequestContext, bus: ExecutionEventBus) {
      const { taskId, contextId } = rc;
      const input = readData<any>(rc.userMessage.parts) ?? {};

      // A person answering a paused task: same task id, the decision comes back with their name on it.
      if (rc.task) {
        bus.publish(ev.task(rc.task));
        const entry = ledger.all().find((e) => e.taskId === taskId);
        const by = String(input.by ?? '').trim();
        if (!entry || (input.decision !== 'approve' && input.decision !== 'reject') || !by) {
          bus.publish(ev.status(taskId, contextId, TaskState.TASK_STATE_INPUT_REQUIRED, 'Still waiting: send {"decision":"approve"|"reject","by":"<your name>"}.'));
          return;
        }
        const d: Decision = input.decision === 'approve'
          ? { ...entry.decision, outcome: 'APPROVED', decidedBy: by }
          : { ...entry.decision, outcome: 'REJECTED', reason: 'not_an_error', decidedBy: by };
        clearPaused(paths.runs, d.reviewId);
        const report = rc.task.history?.[0] ? readData<any>(rc.task.history[0].parts)?.report : undefined;
        await finish(bus, taskId, contextId, d, report);
        return;
      }

      const report = input.report as ReviewItem;
      const reviewId = String(report?.id ?? 'unknown');

      // Idempotency (T-1004): seen this report before? Reply with the first decision; start nothing new.
      const seen = ledger.get(reviewId);
      if (seen) {
        bus.publish(ev.message(`Already decided: ${reviewId} is ${seen.decision.outcome} (task ${seen.taskId.slice(0, 8)}).`, { replayOf: seen.taskId, decision: seen.decision }));
        return;
      }

      bus.publish(ev.task(newTask(taskId, contextId, rc.userMessage)));
      bus.publish(ev.status(taskId, contextId, TaskState.TASK_STATE_WORKING, `Checking ${reviewId}`));
      const world = { answers: loadAnswers(paths.root), sources: loadSources(paths.root), circulars: loadCirculars(paths.root) };
      let d: Decision;
      try {
        d = await triage(report, world, ledger.defectOwner, policy, judge);
      } catch (err) {
        bus.publish(ev.status(taskId, contextId, TaskState.TASK_STATE_FAILED, (err as Error).message));
        return;
      }
      trace(paths.runs, { traceId: reviewId, agent: spec.id, taskId, event: 'decision', state: d.outcome, detail: d.reason ?? d.defect ?? '' });

      if (d.outcome === 'NEEDS_STAFF') {
        ledger.record({ taskId, contextId, decision: d });
        setPaused(paths.runs, { key: reviewId, agent: spec.id, taskId, contextId, summary: `${d.faqId} · ${d.evidence.join(', ')} · ${d.rationale}` });
        bus.publish(ev.artifact(taskId, contextId, 'decision', d));
        bus.publish(ev.status(taskId, contextId, TaskState.TASK_STATE_INPUT_REQUIRED, `${reviewId} needs a person: ${d.rationale} Run: npm run approve -- ${reviewId} --by <name>`));
        return;
      }
      await finish(bus, taskId, contextId, d, report);
    },
  };
}
