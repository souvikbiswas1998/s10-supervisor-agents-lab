// From a circular to the two things a correct answer needs: a citation residents can follow, and sample data that
// proves the answer now says the right thing (and no longer says the wrong one).
import { Source, type Circular } from '../../shared/contract.js';
import type { Case } from '../../eval/regression.js';

export function buildCitation(c: Circular): Source {
  return Source.parse({ id: c.id, title: c.title, section: c.section, url: c.url, updated: c.issued });
}

export function buildSamples(c: Circular, faqId: string): Case[] {
  return c.askedAs.map((question, i) => ({ id: `${c.id}-Q${i + 1}`, question, expect: faqId, mustSay: c.mustSay, mustNotSay: c.mustNotSay }));
}
