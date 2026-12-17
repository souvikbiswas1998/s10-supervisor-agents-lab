// Change requests (.runs/changes/CR-0001.json). One per defect: that is what makes the Fix Builder idempotent.
import { cpSync, existsSync, mkdirSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { ChangeRequest } from '../../shared/contract.js';
import { readJson, writeJson } from '../../runtime/paths.js';

export class ChangeStore {
  private dir: string;
  constructor(private runs: string) { this.dir = join(runs, 'changes'); }

  all(): ChangeRequest[] {
    if (!existsSync(this.dir)) return [];
    return readdirSync(this.dir).filter((f) => f.endsWith('.json')).sort().map((f) => ChangeRequest.parse(readJson(join(this.dir, f), {})));
  }
  get(id: string): ChangeRequest | undefined { return this.all().find((c) => c.id === id); }
  byDefect(defect: string): ChangeRequest | undefined { return this.all().find((c) => c.defect === defect && c.status !== 'DISCARDED'); }
  nextId(): string { return `CR-${String(this.all().length + 1).padStart(4, '0')}`; }
  save(cr: ChangeRequest) { writeJson(join(this.dir, `${cr.id}.json`), ChangeRequest.parse(cr)); }
  sandbox(id: string): string { return join(this.runs, 'sandbox', id); }

  /** After a person approves: copy exactly the change request's files from its sandbox into the working tree. */
  apply(cr: ChangeRequest, root: string) {
    for (const f of cr.files) {
      mkdirSync(dirname(join(root, f)), { recursive: true });
      cpSync(join(this.sandbox(cr.id), f), join(root, f));
    }
  }
}
