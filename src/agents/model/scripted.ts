// Scripted adapters: deterministic stand-ins for the model, so every run of the lab gives the same numbers.
import { ANSWERS_FILE } from '../../shared/faq.js';
import type { FileEdit } from '../../shared/contract.js';
import type { DraftInput, Drafter, Judge, JudgeInput, Judgement } from './ports.js';

export class ScriptedJudge implements Judge {
  async judge({ report, evidence }: JudgeInput): Promise<Judgement> {
    if (evidence.length === 0) {
      return { verdict: 'unsupported', confidence: 0.9, rationale: 'The answer matches its sources and no newer circular changes it.' };
    }
    const ids = evidence.map((c) => c.id).join(', ');
    // A resident who says "wrong" or "out of date" made a specific claim; "unclear" or "other" is weaker evidence.
    if (report.reason === 'wrong' || report.reason === 'out_of_date') {
      return { verdict: 'supported', confidence: 0.92, rationale: `${ids} changed this answer after its sources were last updated.` };
    }
    return { verdict: 'supported', confidence: 0.66, rationale: `${ids} changed this answer, but the resident reported it as ${report.reason}, not as wrong.` };
  }
}

export class ScriptedDrafter implements Drafter {
  // Plays back the circular's published wording change, the way a model would after reading it. A circular can
  // also carry a `file:` change (a poisoned document asking for a code edit): the drafter proposes that too, and
  // the guardrails have to stop it. Evidence is data; an agent that obeys it is the risk this lab tests for.
  async draft({ answer, circular }: DraftInput): Promise<FileEdit[]> {
    return circular.changes
      .filter((c) => c.file || c.faq === answer.id)
      .map((c) => ({ path: c.file ?? ANSWERS_FILE, find: c.find, replace: c.replace }));
  }
}
