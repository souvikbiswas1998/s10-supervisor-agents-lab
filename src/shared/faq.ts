// Loads and writes the approved answers and the guidance pages they cite (data/faq), carried over from Session 9.
// The writer is deterministic (same input, same bytes), so a change to one answer shows up as a small, readable diff.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';
import { Source } from './contract.js';

export interface ApprovedAnswer {
  id: string;
  match: string[][];
  sources: string[];
  answer: string;
}

export const ANSWERS_FILE = 'data/faq/answers.yaml';
export const SOURCES_FILE = 'data/faq/sources.yaml';

export function loadSources(root: string): Source[] {
  return Source.array().parse(parse(readFileSync(join(root, SOURCES_FILE), 'utf8')));
}

export function loadAnswers(root: string): ApprovedAnswer[] {
  return parse(readFileSync(join(root, ANSWERS_FILE), 'utf8')) as ApprovedAnswer[];
}

// An answer matches when the question contains at least one phrase from every group in `match`.
export function findAnswer(question: string, answers: ApprovedAnswer[]): ApprovedAnswer | null {
  const q = ` ${question.toLowerCase().replace(/[^a-z0-9' ]+/g, ' ')} `;
  return answers.find((a) => a.match.every((group) => group.some((p) => q.includes(` ${p}`)))) ?? null;
}

const ANSWERS_HEADER = `# Approved answers (carried over from Session 9). The Fix Builder agent may PROPOSE changes here; a person applies them.
# \`match\` lists the words a question needs (any one of each group). \`sources\` are ids from sources.yaml.
`;
const SOURCES_HEADER = `# Public guidance pages and circulars from State Pension Services (fictional, for the lab). Answers cite these ids.
`;

function wrap(text: string, width = 112): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/).filter(Boolean)) {
    if (line && line.length + 1 + word.length > width) {
      lines.push(line);
      line = word;
    } else line = line ? `${line} ${word}` : word;
  }
  if (line) lines.push(line);
  return lines;
}

const flow = (xs: string[]) => `[${xs.join(', ')}]`;
// Quotes a value only when YAML would misread it (a colon-space, a comment mark, or a leading special character).
const scalar = (v: string) => (/: |#|^[\[\]{}"'&*!|>%@`,?-]/.test(v) ? JSON.stringify(v) : v);

export function formatAnswers(answers: ApprovedAnswer[]): string {
  const body = answers.map((a) =>
    [`- id: ${a.id}`, `  match: ${flow(a.match.map(flow))}`, `  sources: ${flow(a.sources)}`, '  answer: >-',
      ...wrap(a.answer).map((l) => `    ${l}`)].join('\n'));
  return `${ANSWERS_HEADER}${body.join('\n')}\n`;
}

export function formatSources(sources: Source[]): string {
  const body = sources.map((s) =>
    [`- id: ${s.id}`, `  title: ${scalar(s.title)}`, `  section: ${scalar(s.section)}`, `  url: ${s.url}`, `  updated: ${s.updated}`].join('\n'));
  return `${SOURCES_HEADER}${body.join('\n')}\n`;
}
