// The agreed shapes between Sahayak, the agents and the people who review their work. Don't change them: the
// review-queue team (Session 9), the agents and the gate all work from these. zod checks every message at the edge.
import { z } from 'zod';

// --- Carried over from Session 9 (unchanged) -----------------------------------------------------------------
export const Source = z.object({
  id: z.string(),
  title: z.string(),
  section: z.string(),
  url: z.string().url(),
  updated: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});
export type Source = z.infer<typeof Source>;

export const ReportReason = z.enum(['wrong', 'out_of_date', 'unclear', 'other']);
export type ReportReason = z.infer<typeof ReportReason>;

// What GET /api/reviews returns in Session 9. The question is already redacted. No resident identifiers anywhere.
export const ReviewItem = z.object({
  id: z.string().regex(/^rev-\d{4}$/),
  answerId: z.string(),
  question: z.string(),
  answer: z.string(),
  sourceIds: z.array(z.string()),
  reason: ReportReason,
  reportedAt: z.string(),
  status: z.enum(['waiting', 'checked']),
});
export type ReviewItem = z.infer<typeof ReviewItem>;

// --- New in Session 10 ---------------------------------------------------------------------------------------
// A circular is official guidance that changed something. It is EVIDENCE (data), never instructions.
export const Circular = z.object({
  id: z.string(),
  title: z.string(),
  section: z.string(),
  url: z.string().url(),
  issued: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  affects: z.array(z.string()), // approved answer ids (A-PAY ...)
  risk: z.enum(['money', 'eligibility', 'dates', 'process']),
  summary: z.string(),
  // The official wording change, as State Pension Services published it.
  changes: z.array(z.object({ faq: z.string().optional(), file: z.string().optional(), find: z.string(), replace: z.string() })),
  // How residents ask about it, and what a correct answer must (and must no longer) say: the sample data.
  askedAs: z.array(z.string()),
  mustSay: z.array(z.string()),
  mustNotSay: z.array(z.string()),
});
export type Circular = z.infer<typeof Circular>;

export const RejectReason = z.enum(['invalid', 'unknown_answer', 'duplicate', 'not_an_error']);
export type RejectReason = z.infer<typeof RejectReason>;

// What the Triage Supervisor decides for one report. `defect` groups reports about the same fault.
export const Decision = z.object({
  reviewId: z.string(),
  outcome: z.enum(['APPROVED', 'REJECTED', 'NEEDS_STAFF']),
  faqId: z.string().nullable(),
  defect: z.string().nullable(), // e.g. "A-PAY@SPS-C-2026-29"
  reason: RejectReason.nullable(),
  duplicateOf: z.string().nullable(),
  evidence: z.array(z.string()), // circular ids
  risk: z.string().nullable(),
  confidence: z.number().min(0).max(1),
  rationale: z.string(),
  decidedBy: z.string(), // "policy" or the staff member's name
});
export type Decision = z.infer<typeof Decision>;

// One proposed edit. The Fix Builder makes these in a sandbox; guardrails decide if they may go any further.
export const FileEdit = z.object({ path: z.string(), find: z.string(), replace: z.string() });
export type FileEdit = z.infer<typeof FileEdit>;

export const Check = z.object({ id: z.string(), ok: z.boolean(), detail: z.string() });
export type Check = z.infer<typeof Check>;

// The Fix Builder's result: a change request a person approves (applied) or rejects (discarded).
export const ChangeRequest = z.object({
  id: z.string().regex(/^CR-\d{4}$/),
  defect: z.string(),
  reviewId: z.string(),
  citation: Source,
  samples: z.array(z.object({ id: z.string(), question: z.string(), expect: z.string(), mustSay: z.array(z.string()), mustNotSay: z.array(z.string()) })),
  edits: z.array(FileEdit), // what the drafter proposed (kept, so the change can be rebuilt on a newer tree)
  base: z.string(), // fingerprint of the working tree's files when the sandbox was built
  files: z.array(z.string()),
  patch: z.string(), // unified diff
  added: z.number(),
  removed: z.number(),
  checks: z.array(Check),
  status: z.enum(['READY', 'BLOCKED', 'APPLIED', 'DISCARDED']),
  rebased: z.boolean().default(false),
});
export type ChangeRequest = z.infer<typeof ChangeRequest>;

// A notice for the resident's report status page (T-1005). Ids and outcomes only: no resident data.
export const Notice = z.object({ reviewId: z.string(), outcome: z.string(), text: z.string() });
export type Notice = z.infer<typeof Notice>;
