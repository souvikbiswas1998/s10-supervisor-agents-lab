# Design review · Session 10 (your deliverable, T-1006)

Name: ______  ·  Branch / tag: ______  ·  Date: ______

For each row: the **evidence** (a command and what it printed, a trace line, a test name) and the **owner** (who
fixes it if it breaks). "We have guardrails" is not evidence.

| # | Question | Evidence from your run | Owner |
| --- | --- | --- | --- |
| 1 | **Human in the loop.** Which decisions can never be made without a named person? Show one paused task resuming with the same id. | | |
| 2 | **Guardrails.** What stops the Fix Builder from changing a file it shouldn't? Show a BLOCKED change request. | | |
| 3 | **Untrusted input.** What happens when a circular contains an instruction? | | |
| 4 | **Idempotency.** What happens when the same report arrives twice? When the same defect arrives from two reports? | | |
| 5 | **Observability.** Follow one report across agents. How long did the whole journey take? | | |
| 6 | **Testability.** Which rules can you test without starting an agent? Which need the whole flow? | | |
| 7 | **Agent Factory.** What did it take to add the Resident Notifier? What would a fourth agent need? | | |
| 8 | **Stack fit.** Why A2A between these agents and not a function call? Where would a function call be the better choice? | | |
| 9 | **Before production.** Name three things from docs/s10/architecture.md "Known limits" you would do first, in order. | | |

Outcome numbers: reports triaged ____ · staff items ____ · change requests ____ · eval ____ / ____ · stale ____
