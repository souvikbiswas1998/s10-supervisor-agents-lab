// Loads the circulars (data/circulars): the evidence the Triage Supervisor checks a report against.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';
import { Circular } from './contract.js';

export const CIRCULARS_FILE = 'data/circulars/circulars.yaml';

export function loadCirculars(root: string, file = CIRCULARS_FILE): Circular[] {
  return Circular.array().parse(parse(readFileSync(join(root, file), 'utf8')));
}
