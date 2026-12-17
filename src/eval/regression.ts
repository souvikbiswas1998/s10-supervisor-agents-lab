// The regression set (data/eval/regression.yaml): questions residents ask, which approved answer they must get, and
// what that answer must (and must no longer) say. The Fix Builder adds sample cases here with every change request.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';
import { z } from 'zod';

export const REGRESSION_FILE = 'data/eval/regression.yaml';

export const Case = z.object({
  id: z.string(),
  question: z.string(),
  expect: z.string(),
  mustSay: z.array(z.string()),
  mustNotSay: z.array(z.string()),
});
export type Case = z.infer<typeof Case>;

export function loadCases(root: string): Case[] {
  return Case.array().parse(parse(readFileSync(join(root, REGRESSION_FILE), 'utf8')));
}

const list = (xs: string[]) => `[${xs.map((x) => JSON.stringify(x)).join(', ')}]`;

export function formatCases(cases: Case[]): string {
  const head = '# Regression set: every question must get the expected approved answer, saying (and not saying) these phrases.\n';
  return head + cases.map((c) =>
    [`- id: ${c.id}`, `  question: ${JSON.stringify(c.question)}`, `  expect: ${c.expect}`, `  mustSay: ${list(c.mustSay)}`, `  mustNotSay: ${list(c.mustNotSay)}`].join('\n'),
  ).join('\n') + '\n';
}
