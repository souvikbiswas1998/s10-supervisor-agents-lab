// The sandbox: a private copy of the files a change may touch (.runs/sandbox/CR-0001/). The Fix Builder writes ONLY
// here. The working tree changes only when a person approves, and then only the files the guardrails allowed.
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { FileEdit, Source } from '../../shared/contract.js';
import { ANSWERS_FILE, SOURCES_FILE, formatAnswers, formatSources, loadAnswers, loadSources } from '../../shared/faq.js';
import { REGRESSION_FILE, formatCases, loadCases, type Case } from '../../eval/regression.js';

export interface Proposal { faqId: string; citation: Source; samples: Case[]; edits: FileEdit[] }
export interface Sandboxed { dir: string; files: string[]; patch: string; added: number; removed: number; problems: string[] }

/** Copies data/ (and any other file an edit names) into the sandbox, applies the proposal there, and diffs it. */
export function buildInSandbox(root: string, dir: string, p: Proposal): Sandboxed {
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  cpSync(join(root, 'data'), join(dir, 'data'), { recursive: true });
  const problems: string[] = [];

  // 1. Wording edits to approved answers are applied to the answer text, then the file is written the standard way.
  const answers = loadAnswers(dir);
  const target = answers.find((a) => a.id === p.faqId);
  if (!target) problems.push(`no approved answer ${p.faqId}`);
  for (const e of p.edits.filter((x) => x.path === ANSWERS_FILE)) {
    const hit = answers.find((a) => a.answer.includes(e.find));
    if (!hit) problems.push(`the draft's text was not found in ${ANSWERS_FILE}: "${e.find.slice(0, 60)}…"`);
    else hit.answer = hit.answer.replace(e.find, e.replace);
  }
  // 2. The citation: the answer cites the circular, and sources.yaml knows it.
  if (target && !target.sources.includes(p.citation.id)) target.sources = [...target.sources, p.citation.id];
  writeFileSync(join(dir, ANSWERS_FILE), formatAnswers(answers));
  const sources = loadSources(dir);
  if (!sources.some((s) => s.id === p.citation.id)) writeFileSync(join(dir, SOURCES_FILE), formatSources([...sources, p.citation]));
  // 3. The sample data joins the regression set.
  const cases = loadCases(dir);
  const fresh = p.samples.filter((s) => !cases.some((c) => c.id === s.id));
  if (fresh.length) writeFileSync(join(dir, REGRESSION_FILE), formatCases([...cases, ...fresh]));

  // 4. Any other edit the draft proposed is applied as plain text, so the guardrails see exactly what it would do.
  for (const e of p.edits.filter((x) => x.path !== ANSWERS_FILE)) {
    const src = join(root, e.path);
    const dst = join(dir, e.path);
    if (!existsSync(dst)) {
      mkdirSync(dirname(dst), { recursive: true });
      if (existsSync(src)) cpSync(src, dst);
      else writeFileSync(dst, '');
    }
    const text = readFileSync(dst, 'utf8');
    writeFileSync(dst, text.includes(e.find) ? text.replace(e.find, e.replace) : `${text}${e.replace}\n`);
  }
  return { dir, ...diff(root, dir), problems };
}

/** Which files differ from the working tree, as one unified diff with repo-relative paths, plus line counts. */
export function diff(root: string, dir: string) {
  const files: string[] = [];
  let patch = '';
  let added = 0;
  let removed = 0;
  for (const rel of walk(dir)) {
    const a = join(root, rel);
    const b = join(dir, rel);
    const before = existsSync(a) ? readFileSync(a, 'utf8') : null;
    if (before === readFileSync(b, 'utf8')) continue;
    files.push(rel);
    const from = before === null ? '/dev/null' : a;
    const [plus = '0', minus = '0'] = git(['diff', '--no-index', '--numstat', from, b]).trim().split('\t');
    added += Number(plus) || 0;
    removed += Number(minus) || 0;
    patch += git(['diff', '--no-index', '--no-color', '--unified=1', from, b])
      .split('\n')
      .map((l, i) => (i === 0 ? `diff --git a/${rel} b/${rel}` : l)) // git printed absolute paths here
      .map((l) => (l.startsWith('--- ') ? (before === null ? '--- /dev/null' : `--- a/${rel}`) : l.startsWith('+++ ') ? `+++ b/${rel}` : l))
      .join('\n');
  }
  return { files, patch, added, removed };
}

function git(args: string[]): string {
  try {
    return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  } catch (err) {
    return String((err as { stdout?: string }).stdout ?? ''); // git diff --no-index exits 1 when the files differ
  }
}

function walk(dir: string, rel = ''): string[] {
  return readdirSync(join(dir, rel)).flatMap((name) => {
    const r = rel ? `${rel}/${name}` : name;
    return statSync(join(dir, r)).isDirectory() ? walk(dir, r) : [r];
  });
}
