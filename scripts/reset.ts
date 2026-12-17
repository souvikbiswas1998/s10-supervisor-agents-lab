// npm run reset: forget every decision, change request and trace (.runs/). Restart npm run agents afterwards.
// It does not undo applied changes: git restore data/ does that.
import { rmSync } from 'node:fs';
import { paths } from './lib.js';

rmSync(paths.runs, { recursive: true, force: true });
console.log(`✓ cleared ${paths.runs}. Restart npm run agents (Ctrl+C, then again). Undo applied fixes with: git restore data/`);
