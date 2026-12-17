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
  // TODO T-1001 (demo move 3). In order:
  //   1. ReviewItem.safeParse(raw)      → REJECTED invalid
  //   2. answer in the approved set?    → REJECTED unknown_answer
  //   3. evidence: newer circulars about this answer that it doesn't cite; defect = `${answer.id}@${circular.id}`
  //   4. owner(defect) is another report → REJECTED duplicate (duplicateOf)
  //   5. judge.judge(...) unsupported   → REJECTED not_an_error
  //   6. policy: humanApprovalFor risk or confidence < autoApproveAt → NEEDS_STAFF, else APPROVED by "policy"
  void [raw, world, owner, policy, judge, ReviewItem, sameSet, decision];
  throw new Error('T-1001: triage() is not built yet. Every report fails until it is.');
}
