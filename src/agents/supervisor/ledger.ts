// The supervisor's ledger (.runs/ledger.json): every report it has decided, and which report first raised each
// defect. It is what makes triage idempotent: the same report sent twice gets the same answer, not a second fix.
import { join } from 'node:path';
import type { Decision } from '../../shared/contract.js';
import { readJson, writeJson } from '../../runtime/paths.js';

export interface LedgerEntry { taskId: string; contextId: string; decision: Decision; handoff?: unknown }
interface LedgerFile { reports: Record<string, LedgerEntry>; defects: Record<string, string> }

export class Ledger {
  private file: string;
  constructor(runs: string) { this.file = join(runs, 'ledger.json'); }

  private read(): LedgerFile { return readJson<LedgerFile>(this.file, { reports: {}, defects: {} }); }

  get(reviewId: string): LedgerEntry | undefined { return this.read().reports[reviewId]; }

  defectOwner = (defect: string): string | undefined => this.read().defects[defect];

  record(entry: LedgerEntry) {
    const f = this.read();
    f.reports[entry.decision.reviewId] = entry;
    const d = entry.decision;
    if (d.defect && d.outcome !== 'REJECTED' && !f.defects[d.defect]) f.defects[d.defect] = d.reviewId;
    writeJson(this.file, f);
  }

  all(): LedgerEntry[] { return Object.values(this.read().reports); }
}
