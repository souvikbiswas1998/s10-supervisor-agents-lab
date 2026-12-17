# Architecture: two agents, one protocol, one factory

```
 Session 9 review queue                         A2A (JSON-RPC, protocol v1.0)
 (GET /api/reviews, redacted)                    │
        │  npm run triage                         ▼
        ▼                              ┌────────────────────────┐ delegates  ┌─────────────────────────┐
  ┌───────────┐  {report}              │ Triage Supervisor :4310│──────────▶│ Fix Builder :4320        │
  │ intake    │──────────────────────▶ │ validate → evidence →  │  {decision,│ citation → samples →     │
  │ (client)  │◀── COMPLETED/REJECTED/ │ judge → policy         │   report}  │ draft → sandbox →        │
  └───────────┘    INPUT_REQUIRED      └──────────┬─────────────┘◀──────────│ guardrails → wait        │
        ▲                                         │ notify        INPUT_REQ  └────────────┬────────────┘
        │ npm run approve -- rev-0002 --by Meera  ▼                                       │ approve CR-0001
   a named person ───────────────────── Resident Notifier :4330            working tree ◀─┘ (files from sandbox)
```

Everything is made by the **Agent Factory**: `agents/<id>.agent.yaml` + `agents/templates/<kind>.yaml` →
checked spec → generated Agent Card → executor from the registry → tracing wrapper → SDK request handler → server.

## Decisions and why

| Concern | Decision | Where |
| --- | --- | --- |
| Human in the loop | Two pauses, both A2A `INPUT_REQUIRED` on the same task: (1) money/eligibility or low confidence decisions, (2) applying any change. A name is required to resume. Claude Code is denied `npm run approve`. | `triage.ts` step 6, fix `executor.ts`, `.claude/settings.json` |
| Guardrails on autonomous change | Sandbox only; exact-path allowlist from the spec; protected files; ≤3 files, ≤40 lines; eval must pass; the factory refuses `applyNeedsHuman: false`. Stale base → rebuilt and re-checked before applying. | `guardrails.ts`, `sandbox.ts`, `spec.ts` |
| Untrusted input | Reports carry only an answer id and a reason (Session 9). Circulars are evidence, not instructions; a poisoned circular is a gate test. | `scripted.ts`, `g3-guardrails.test.ts` |
| Idempotency | Supervisor keyed on report id (ledger), Fix Builder keyed on defect. Retries get a message reply with `replayOf`. | `ledger.ts`, `changes.ts` |
| Observability | The factory wraps every executor: each state change, artifact and decision is a JSON line with `traceId` = report id. Ids only, no resident text. | `create.ts` `withTrace`, `trace.ts` |
| Testability | Rules are pure (`triage()`), models are ports with scripted adapters, agents start on free ports in tests, the gate runs the whole flow in a temp folder. | `ports.ts`, `tests/gate/helpers.ts` |
| Coupling | Agents know each other only by spec id → URL (factory). The contract is zod at every edge. | `context.ts`, `contract.ts` |

## Known limits (say them out loud)

- Task stores are in memory: restart `npm run agents` and paused tasks are lost (the ledger survives). Production:
  the SDK's database task store (`@a2a-js/sdk/server/database`).
- No authentication between agents: production adds the card's `securitySchemes` and a bearer token or mTLS.
- One process, sequential triage. Production: a queue in front of the supervisor; idempotency keys make redelivery safe.
- The scripted judge is a rule. A real model needs its own eval set before its confidence can be trusted.
