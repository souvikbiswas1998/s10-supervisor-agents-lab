// The Triage Supervisor's rules, as one pure function: validate the report, find evidence, ask the judge, apply the
// policy. No A2A, no files, no clock: the gate tests all 20 of the day's reports against it directly.
import { ReviewItem, type Circular, type Decision, type Source } from '../../shared/contract.js';
import type { ApprovedAnswer } from '../../shared/faq.js';
import type { Policy } from '../../factory/spec.js';
import type { Judge } from '../model/ports.js';

export interface World { answers: ApprovedAnswer[]; sources: Source[]; circulars: Circular[] }

/** Which report first raised a defect (from the ledger), so later reports about the same fault are linked to it. */
export type DefectOwner = (defect: string) => string | undefined;

const sameSet = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x));

function decision(reviewId: string, d: Partial<Decision>): Decision {
  return {
    reviewId, outcome: 'REJECTED', faqId: null, defect: null, reason: null, duplicateOf: null, evidence: [],
    risk: null, confidence: 1, rationale: '', decidedBy: 'policy', ...d,
  };
}

export async function triage(raw: unknown, world: World, owner: DefectOwner, policy: Policy, judge: Judge): Promise<Decision> {
  // 1. Validate the shape at the edge. A malformed report is rejected, never guessed at.
  const parsed = ReviewItem.safeParse(raw);
  const rid = String((raw as { id?: unknown } | null)?.id ?? 'unknown');
  if (!parsed.success) return decision(rid, { reason: 'invalid', rationale: `Not a valid report: ${parsed.error.issues[0]?.message}` });
  const report = parsed.data;

  // 2. Was this answer really served from the approved set? (Text and sources must match one approved answer.)
  const answer = world.answers.find((a) => a.answer === report.answer && sameSet(a.sources, report.sourceIds));
  if (!answer) return decision(report.id, { reason: 'unknown_answer', rationale: 'This answer is not in the approved set, so there is nothing to correct.' });

  // 3. Evidence: a circular about this answer, issued after its sources were last updated, that it doesn't cite yet.
  const cited = world.sources.filter((s) => answer.sources.includes(s.id));
  const lastUpdated = cited.map((s) => s.updated).sort().at(-1) ?? '0000-00-00';
  const evidence = world.circulars.filter((c) => c.affects.includes(answer.id) && c.issued > lastUpdated && !answer.sources.includes(c.id));
  const defect = evidence[0] ? `${answer.id}@${evidence[0].id}` : null;
  const base = { faqId: answer.id, defect, evidence: evidence.map((c) => c.id), risk: evidence[0]?.risk ?? null };

  // 4. Same fault already raised by another report? Link it; don't open a second fix.
  const first = defect ? owner(defect) : undefined;
  if (first && first !== report.id) {
    return decision(report.id, { ...base, reason: 'duplicate', duplicateOf: first, rationale: `Same fault as ${first} (${defect}).` });
  }

  // 5. Ask the judge whether the evidence supports the report.
  const j = await judge.judge({ report, answer, sources: cited, evidence });
  if (j.verdict === 'unsupported') {
    return decision(report.id, { ...base, reason: 'not_an_error', confidence: j.confidence, rationale: j.rationale });
  }

  // 6. Policy: some risks always go to a person; so does anything the judge isn't sure about.
  const risky = base.risk !== null && policy.humanApprovalFor.includes(base.risk as Policy['humanApprovalFor'][number]);
  const unsure = j.confidence < policy.autoApproveAt;
  if (risky || unsure) {
    const why = risky ? `${base.risk} changes always need a person` : `confidence ${j.confidence} is below ${policy.autoApproveAt}`;
    return decision(report.id, { ...base, outcome: 'NEEDS_STAFF', confidence: j.confidence, rationale: `${j.rationale} Held for staff: ${why}.` });
  }
  return decision(report.id, { ...base, outcome: 'APPROVED', confidence: j.confidence, rationale: j.rationale });
}
