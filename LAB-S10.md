# Session 10 · Supervisor agents, A2A and the Agent Factory (learner guide)

**The case: "The Queue That Outgrew Its Reviewers."** Sahayak (Session 9) now gets about **140 "Report a problem"
reports a day**; two staff clear about 40. Most are duplicates or the answer was right, but three answers really are
out of date since last month's circulars. You build the agents that triage the queue and prepare the fixes, with
people deciding what matters. Read [`docs/s10/case.md`](docs/s10/case.md) first.

Guided lab 55 min: setup 5 · Part 1 guardrails 20 · Part 2 idempotency 15 · Part 3 a day in the queue 15.
Independent build 40 min: Part 4 a new agent from the factory 20 · Part 5 design review 20.

**Commit after each task card.** **Done means:** `npm run gate` ends with `✓ AGENT GATE PASSED` and
`docs/s10/design-review.md` has evidence in every row.

---

## Setup (5 min)

You start from what Priya built in the demo (`origin/s10/demo-2-handoff`), not from `main`.

```bash
git clone https://github.com/vaibhavvashishtha/s10-supervisor-agents-lab.git
cd s10-supervisor-agents-lab
npm ci
npm run pin-sonnet
npm run doctor                     # ALL GOOD
git switch -c build/$(whoami) origin/s10/demo-2-handoff
npm run gate -- --quiet
```

New VM? First `git config --global user.name "Your Name"` and `git config --global user.email "you@example.com"`.

Expected, the last lines:

```
✓ G1 Supervisor validates and decides all 20 reports
✓ G2 People approve money, unsure calls and every change
✗ G3 Guardrails block out-of-lane and oversized changes   (T-1003)
✗ G4 Retries replay; one change request per defect   (T-1004)
✓ G5 One trace follows a report across agents
✗ G6 Every agent from a spec; notifier from a template   (T-1005)
✓ G7 Eval green after approvals (14/14, 0 stale)

4/7 checks
✗ AGENT GATE NOT PASSED
```

Type **READY** in chat. Open a second terminal in the same folder: **T1** runs the agents, **T2** everything else.

```bash
# T1
npm run agents                     # 2 agents: supervisor :4310, fix builder :4320
# T2
npm run triage -- rev-0001
npm run trace -- rev-0001
```

---

## Part 1 · Guardrails on autonomous changes (20 min) · T-1003

The Fix Builder drafts changes by itself. Today a poisoned circular can make it propose an edit to `scripts/gate.ts`
and the change request would still be READY. Make `checkChange()` keep it in its lane.

```bash
npm run task -- T-1003
claude
```

Prompt (paste):

```
Implement tasks/T-1003.md in src/agents/fix/guardrails.ts. Exact-path allowlist, protected files from package.json,
max files, max lines, and the eval only for drafts that passed those. Explain each check's detail string. Write
tests/agents/guardrails.test.ts with hand-made Sandboxed values. Run npm test, npm run scope, npm run gate.
```

Check: `npm run gate -- --quiet` shows `✓ G3`. Then commit: `git add -A && git commit -m "T-1003: guardrails"`.

Think about it: why must the allowlist be exact paths and not `data/`?

---

## Part 2 · Safe to retry (15 min) · T-1004

```bash
npm run task -- T-1004
claude
```

Prompt:

```
Implement tasks/T-1004.md. Key the supervisor on the report id (Ledger.get) and the Fix Builder on the defect
(ChangeStore.byDefect). A replay is an A2A message reply with replayOf, not a new task. Tests in
tests/agents/idempotency.test.ts. Run npm test, npm run scope and npm run gate.
```

See it (restart T1 first: Ctrl+C, `npm run agents`; then in T2 `npm run reset` once):

```bash
npm run triage -- rev-0001
npm run triage -- rev-0001       # second time: REPLAY, no second change request
```

Check: `✓ G4`. Commit.

---

## Part 3 · A day in the queue (15 min)

Restart T1, then in T2:

```bash
npm run reset
npm run triage -- --all          # 20 report(s): 1 COMPLETED · 2 INPUT_REQUIRED · 17 REJECTED
npm run approve                  # what waits for a person: CR-0001, rev-0002, rev-0004
claude                           # then: /review-cr CR-0001   (read-only review; it can't approve)
```

You are the named person now. In T2 (not in Claude Code):

```bash
npm run approve -- rev-0002 --by <your name>    # money change: only a person can approve it → CR-0002
npm run approve -- rev-0004 --by <your name>    # unsure (0.66) → CR-0003
npm run approve -- CR-0003 --by <your name>
npm run approve -- CR-0002 --by <your name>
npm run approve -- CR-0001 --by <your name>     # built on an older tree: rebuilt and re-checked, then applied
npm run eval                                    # Regression: 14/14 pass · Stale answers: 0 · ✓ EVAL GREEN
git diff --stat data/                           # 3 files changed
npm run trace -- rev-0002
```

Keep the applied changes (`git add data && git commit -m "CR-0001..3 approved by <name>"`) or undo them
(`git restore data/`).

---

## Part 4 · A new agent from the factory (20 min, independent) · T-1005

Residents should hear what happened to their report. Make the **Resident Notifier** from the `notifier` template.

```bash
npm run task -- T-1005
npm run factory -- new resident-notifier notifier
claude
```

Prompt:

```
Implement tasks/T-1005.md. The spec is already started in agents/resident-notifier.agent.yaml. The executor returns
a Notice (src/shared/contract.ts) with ids and outcomes only. Wire it with one registry line and the supervisor
spec's notify list: do not change the supervisor's code. Run npm run factory -- list, npm test, npm run scope.
```

Check: `npm run factory -- list` shows 3 agents. Restart T1, `npm run triage -- rev-0003` shows `artifact notice`.
`✓ G6`. Commit.

---

## Part 5 · Design review (20 min, independent) · T-1006

Fill in [`docs/s10/design-review.md`](docs/s10/design-review.md): every row with evidence from your own run.
Then `npm run gate` → `✓ AGENT GATE PASSED`, commit, and tag `git tag s10-<yourname>`.

---

## Stuck?

```bash
git stash                                       # keep your typing
git switch -c rescue origin/s10/solution        # the finished lab
npm ci && npm run agents                       # in T1: restart the agents
```

| You see | Do this |
| --- | --- |
| `... is not answering ... Is npm run agents running?` | Start T1: `npm run agents`. After a code change, restart it |
| `EADDRINUSE :4310` | An old `npm run agents` is still running: close that terminal, or `pkill -f factory/spawn` |
| `rev-0002 is not waiting for a person` | You restarted the agents, which forgets paused tasks: `npm run reset`, then triage again |
| `Who is deciding?` | Add your name: `--by Asha` |
| `Blocked by task boundary` | The hook is working: that file isn't in the card's scope |
| Approve inside Claude Code is denied | On purpose: people approve. Type it in T2, or `!npm run approve …` |
| `npm test` fails on a fresh clone | `git switch -c fresh origin/s10/demo-2-handoff`, `npm ci`, `npm test` |
