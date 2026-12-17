// The eval: runs the regression set against the approved answers (the same matcher Sahayak uses) and lists stale
// answers: ones a newer circular changed that don't cite it yet. The Fix Builder runs this in its sandbox.
import { loadCirculars } from '../shared/circulars.js';
import { findAnswer, loadAnswers, loadSources } from '../shared/faq.js';
import { loadCases } from './regression.js';

export interface EvalResult {
  cases: { id: string; ok: boolean; why: string }[];
  passed: number;
  stale: string[]; // "A-PAY (SPS-C-2026-29)"
  unresolved: string[]; // source ids an answer cites that sources.yaml doesn't have
}

export function runEval(root: string): EvalResult {
  const answers = loadAnswers(root);
  const sources = loadSources(root);
  const known = new Set(sources.map((s) => s.id));
  const cases = loadCases(root).map((c) => {
    const a = findAnswer(c.question, answers);
    if (!a || a.id !== c.expect) return { id: c.id, ok: false, why: `got ${a?.id ?? 'no answer'}, expected ${c.expect}` };
    const text = a.answer.toLowerCase();
    const missing = c.mustSay.filter((p) => !text.includes(p.toLowerCase()));
    const banned = c.mustNotSay.filter((p) => text.includes(p.toLowerCase()));
    if (missing.length || banned.length) {
      return { id: c.id, ok: false, why: [missing.length && `missing "${missing.join('", "')}"`, banned.length && `still says "${banned.join('", "')}"`].filter(Boolean).join('; ') };
    }
    return { id: c.id, ok: true, why: '' };
  });
  const stale: string[] = [];
  for (const circ of loadCirculars(root)) {
    for (const id of circ.affects) {
      const a = answers.find((x) => x.id === id);
      if (!a || a.sources.includes(circ.id)) continue;
      const last = sources.filter((s) => a.sources.includes(s.id)).map((s) => s.updated).sort().at(-1) ?? '';
      if (circ.issued > last) stale.push(`${id} (${circ.id})`);
    }
  }
  const unresolved = answers.flatMap((a) => a.sources.filter((s) => !known.has(s)).map((s) => `${a.id} → ${s}`));
  return { cases, passed: cases.filter((c) => c.ok).length, stale, unresolved };
}
