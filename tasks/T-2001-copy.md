---
id: T-2001
title: Fail closed on empty or inconsistent Fix Builder evidence
base: head
scope: [src/agents/fix/executor.ts, src/agents/fix/evidence.ts, tests/unit/sandbox.test.ts, tests/agents/fix-handoff.test.ts]
reads: [src/shared/contract.ts, src/shared/circulars.ts, src/shared/faq.ts, tests/gate/g1-triage.test.ts, tests/gate/g4-idempotency.test.ts, tests/gate/g7-eval.test.ts]
max_prod_files: 2
max_changed_lines: 240
---

# T-2001 · Fail closed on empty or inconsistent Fix Builder evidence

## Goal

Before drafting or creating a change request, validate that an APPROVED Supervisor decision identifies one coherent FAQ and circular, and that the circular can produce at least one usable regression sample. Invalid or incomplete handoffs must fail closed: do not create a READY request, pause for human approval, or leave sandbox output for that handoff.

## Explanation

The shared contract permits empty evidence and sample arrays, and the Fix Builder currently selects the first evidence ID, looks up the FAQ independently, and maps `askedAs` directly into samples. It does not verify that the evidence circular affects the selected FAQ or that the `defect` value agrees with the FAQ and circular IDs. As a result, incomplete or mismatched evidence can progress farther than intended, and an empty `askedAs` list produces no regression cases. Validate these relationships at the Fix Builder boundary before drafting or sandbox creation. This is a Sahayak edge case analogous to the retail modules disagreeing about a zero-quantity line; this repository has no retail modules or quantity field.

## Acceptance criteria

1. A valid decision for A-PAY and SPS-C-2026-29 still builds the expected citation and two non-empty sample cases.
2. An APPROVED decision with missing or empty evidence, an unknown circular or FAQ, a circular that does not affect the selected FAQ, or a `defect` inconsistent with `faqId@circularId` fails before drafting or sandbox creation. It produces no READY change request and does not pause for approval.
3. A circular whose `askedAs` list is empty or contains no usable non-blank question cannot produce a READY change request with zero usable samples. Valid non-blank sample questions remain represented in the generated cases.
4. Invalid handoffs leave no sandbox output or change request; valid handoffs retain existing sandbox-only behavior and require a named person’s approval before any working-tree change.
5. Add focused unit and executor/handoff tests for the valid case and each invalid edge case. Do not modify the shared contract, fixture data, or protected gate tests.
6. The completion record summarizes coding-assistant mistakes and their corrections, and records runtime rejection evidence using IDs, states, and counts only—never report text or resident-identifying data.

## Checked by

`npm test`, `npm run check`, and `npm run scope`; then `npm run gate` to confirm the relevant G1, G4, and G7 regressions. Gate verification depends on the prerequisite Supervisor and idempotency behavior being implemented.
