// The Fix Builder agent (A2A skill prepare-fix). Receives an APPROVED decision from the Triage Supervisor and,
// on its own: builds the citation, builds sample data, drafts the wording change, applies it in a sandbox, and runs
// the guardrails. It never changes the working tree by itself:
//   all checks pass → INPUT_REQUIRED: change request READY, waiting for a person (npm run approve -- CR-0001)
//   any check fails → FAILED: change request BLOCKED, nothing applied
//   person approves → files copied from the sandbox, COMPLETED · person rejects → REJECTED, sandbox kept for audit
import type { AgentExecutor, ExecutionEventBus, RequestContext } from '@a2a-js/sdk/server';
import { ev, newTask, readData, TaskState } from '../../a2a/parts.js';
import type { AgentContext } from '../../factory/context.js';
import { loadCirculars } from '../../shared/circulars.js';
import type { ChangeRequest, Decision, ReviewItem } from '../../shared/contract.js';
import { loadAnswers } from '../../shared/faq.js';
import { trace } from '../../runtime/trace.js';
import { clearPaused, setPaused } from '../../runtime/paused.js';
import { drafterFor } from '../model/select.js';
import { ChangeStore } from './changes.js';
import { buildCitation, buildSamples } from './evidence.js';
import { checkChange, fingerprint } from './guardrails.js';
import { buildInSandbox } from './sandbox.js';

export function fixExecutor(ctx: AgentContext): AgentExecutor {
  const { spec, paths } = ctx;
  const guardrails = spec.guardrails!;
  const store = new ChangeStore(paths.runs);
  const drafter = drafterFor(spec);

  async function resume(rc: RequestContext, bus: ExecutionEventBus) {
    const { taskId, contextId } = rc;
    bus.publish(ev.task(rc.task!));
    const input = readData<any>(rc.userMessage.parts) ?? {};
    const cr = store.all().find((c) => c.status === 'READY' && rc.task!.artifacts.some((a) => readData<any>(a.parts)?.id === c.id));
    const by = String(input.by ?? '').trim();
    if (!cr || (input.decision !== 'approve' && input.decision !== 'reject') || !by) {
      bus.publish(ev.status(taskId, contextId, TaskState.TASK_STATE_INPUT_REQUIRED, 'Still waiting: send {"decision":"approve"|"reject","by":"<your name>"}.'));
      return;
    }
    clearPaused(paths.runs, cr.id);
    if (input.decision === 'reject') {
      store.save({ ...cr, status: 'DISCARDED' });
      bus.publish(ev.status(taskId, contextId, TaskState.TASK_STATE_REJECTED, `${cr.id} discarded by ${by}. The working tree was never changed.`));
      return;
    }
    // Stale base? Another change was applied since this sandbox was built (CR-0001 before CR-0002). Rebuild the same
    // proposal on the current tree and run every guardrail again; copying old files would undo the other change.
    let current = cr;
    if (fingerprint(paths.root, cr.files) !== cr.base) {
      const sb = buildInSandbox(paths.root, store.sandbox(cr.id), { faqId: cr.defect.split('@')[0]!, citation: cr.citation, samples: cr.samples, edits: cr.edits });
      const base = fingerprint(paths.root, sb.files);
      const checks = checkChange(guardrails, sb, cr.defect.split('@')[0]!, { root: paths.root, before: base });
      current = { ...cr, base, files: sb.files, patch: sb.patch, added: sb.added, removed: sb.removed, checks, rebased: true };
      if (!checks.every((c) => c.ok)) {
        store.save({ ...current, status: 'BLOCKED' });
        const failed = checks.filter((c) => !c.ok).map((c) => c.id).join(', ');
        bus.publish(ev.status(taskId, contextId, TaskState.TASK_STATE_FAILED, `${cr.id} no longer applies to the current tree (${failed}). Nothing was applied.`));
        return;
      }
    }
    store.apply(current, paths.root);
    const applied: ChangeRequest = { ...current, status: 'APPLIED' };
    store.save(applied);
    trace(paths.runs, { traceId: cr.reviewId, agent: spec.id, taskId, event: 'applied', detail: `${cr.id} by ${by}` });
    bus.publish(ev.artifact(taskId, contextId, 'change_request', applied));
    const note = applied.rebased ? ` (rebuilt on the current tree, ${applied.checks.length}/${applied.checks.length} checks passed again)` : '';
    bus.publish(ev.status(taskId, contextId, TaskState.TASK_STATE_COMPLETED, `${cr.id} applied by ${by}${note}: ${applied.files.join(', ')}. Review with git diff, then commit.`));
  }

  return {
    cancelTask: async () => {},
    async execute(rc: RequestContext, bus: ExecutionEventBus) {
      if (rc.task) return resume(rc, bus);
      const { taskId, contextId } = rc;
      const { decision, report } = (readData<any>(rc.userMessage.parts) ?? {}) as { decision?: Decision; report?: ReviewItem };

      // Idempotency (T-1004): one change request per defect, however many times it arrives.
      const existing = decision?.defect ? store.byDefect(decision.defect) : undefined;
      if (existing) {
        bus.publish(ev.message(`${existing.id} already covers ${existing.defect} (${existing.status}).`, { replayOf: existing.id, status: existing.status }));
        return;
      }

      bus.publish(ev.task(newTask(taskId, contextId, rc.userMessage)));
      if (!decision || decision.outcome !== 'APPROVED' || !decision.defect || !decision.faqId) {
        bus.publish(ev.status(taskId, contextId, TaskState.TASK_STATE_REJECTED, 'I only build fixes for APPROVED decisions with a defect.'));
        return;
      }
      bus.publish(ev.status(taskId, contextId, TaskState.TASK_STATE_WORKING, `Building a fix for ${decision.defect}`));
      const circular = loadCirculars(paths.root).find((c) => c.id === decision.evidence[0]);
      const answer = loadAnswers(paths.root).find((a) => a.id === decision.faqId);
      if (!circular || !answer) {
        bus.publish(ev.status(taskId, contextId, TaskState.TASK_STATE_FAILED, `Evidence ${decision.evidence[0]} or answer ${decision.faqId} not found.`));
        return;
      }

      // 1. Citation and 2. sample data, from the circular.
      const citation = buildCitation(circular);
      const samples = buildSamples(circular, answer.id);
      bus.publish(ev.artifact(taskId, contextId, 'citation', citation));
      bus.publish(ev.artifact(taskId, contextId, 'samples', { cases: samples }));

      // 3. The draft, applied in a sandbox; 4. the guardrails.
      const edits = await drafter.draft({ answer, circular });
      const id = store.nextId();
      const sb = buildInSandbox(paths.root, store.sandbox(id), { faqId: answer.id, citation, samples, edits });
      const before = fingerprint(paths.root, sb.files);
      const checks = checkChange(guardrails, sb, answer.id, { root: paths.root, before });
      const ready = checks.length > 0 && checks.every((c) => c.ok);
      const cr: ChangeRequest = {
        id, defect: decision.defect, reviewId: decision.reviewId, citation, samples, edits, base: before, files: sb.files,
        patch: sb.patch, added: sb.added, removed: sb.removed, checks, status: ready ? 'READY' : 'BLOCKED', rebased: false,
      };
      store.save(cr);
      for (const c of checks) trace(paths.runs, { traceId: decision.reviewId, agent: spec.id, taskId, event: 'guardrail', state: c.ok ? 'PASS' : 'FAIL', detail: c.id });
      bus.publish(ev.artifact(taskId, contextId, 'change_request', cr));

      if (!ready) {
        const failed = checks.filter((c) => !c.ok).map((c) => `${c.id} (${c.detail})`).join('; ');
        bus.publish(ev.status(taskId, contextId, TaskState.TASK_STATE_FAILED, `${id} BLOCKED by guardrails: ${failed}. Nothing was applied.`));
        return;
      }
      setPaused(paths.runs, { key: id, agent: spec.id, taskId, contextId, summary: `${decision.defect} · ${sb.files.length} files · +${sb.added} −${sb.removed}` });
      bus.publish(ev.status(taskId, contextId, TaskState.TASK_STATE_INPUT_REQUIRED, `${id} READY: ${sb.files.length} files, +${sb.added} −${sb.removed}, ${checks.length}/${checks.length} checks. Run: npm run approve -- ${id} --by <name>`));
      void report;
    },
  };
}
