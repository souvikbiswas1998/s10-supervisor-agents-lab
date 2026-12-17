// npm test: the unit tests (tests/unit) and the tests you write with each task (tests/agents).
// The gate (tests/gate) runs from npm run gate.
import { defineConfig } from 'vitest/config';

export default defineConfig({ test: { include: ['tests/unit/**/*.test.ts', 'tests/agents/**/*.test.ts'], testTimeout: 20_000 } });
