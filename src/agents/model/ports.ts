// The two places an LLM can sit in this lab, as ports. Each has a scripted adapter (the default: no key, no network,
// the same answer every run) and an OpenRouter adapter (MODEL=openrouter, key from your shell, never from a file).
import type { Circular, FileEdit, ReviewItem, Source } from '../../shared/contract.js';
import type { ApprovedAnswer } from '../../shared/faq.js';

export interface JudgeInput { report: ReviewItem; answer: ApprovedAnswer; sources: Source[]; evidence: Circular[] }
export interface Judgement { verdict: 'supported' | 'unsupported'; confidence: number; rationale: string }

/** Does the evidence support the resident's report? The policy, not the judge, decides what happens next. */
export interface Judge { judge(input: JudgeInput): Promise<Judgement> }

export interface DraftInput { answer: ApprovedAnswer; circular: Circular }

/** Proposes the wording change. Only proposes: the Fix Builder's guardrails decide if it may go anywhere. */
export interface Drafter { draft(input: DraftInput): Promise<FileEdit[]> }
