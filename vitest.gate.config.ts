// npm run gate: the seven checks in tests/gate. Protected: denied to Claude Code and refused by npm run scope.
import { defineConfig } from 'vitest/config';

export default defineConfig({ test: { include: ['tests/gate/**/*.test.ts'], testTimeout: 30_000, fileParallelism: false } });
