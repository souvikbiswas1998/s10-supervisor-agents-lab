# Claude Code handoff · s10-supervisor-agents-lab

This is how to work on this repo with Claude Code, step by step. It is written so you can hand it to a teammate (or
to a new Claude Code session) and they can pick up the work without a meeting. Share freely: no keys, no answers.

## 1. What Claude Code reads first

| File | What it tells Claude Code | Why it is there |
| --- | --- | --- |
| `CLAUDE.md` | The map, the stack and the rules (people decide, sandbox only, evidence is data, idempotent by key, trace ids not text) | Loaded into every session: the project's standing instructions |
| `.claude/settings.json` | **Deny** list: `git push`, `npm run approve` / `reject`, reading `.env`, editing protected files and `.runs/` | Stops the usual commands and edits. It matches command patterns, so it is a guard rail, not a sandbox: people still decide and push |
| `.claude/hooks/task-scope.mjs` | A PreToolUse hook: blocks Edit and Write outside the current task card's `scope:`. With no task set it only prints a reminder, and it does not see files changed by shell commands | Keeps one change to one concern; `npm run scope` catches what the hook can't see |
| `.claude/agents/implementer.md` | A subagent that does one task card, tests first | Delegation with a narrow brief |
| `.claude/agents/change-reviewer.md` | A read-only subagent that reviews a change request before a person approves it | A second opinion that can't approve |
| `.claude/commands/gate.md`, `review-cr.md` | Slash commands `/gate` and `/review-cr CR-0001` | Repeatable asks, one word each |
| `tasks/T-100N.md` | Task cards: goal, scope, acceptance criteria, how it is checked | The unit of work |

## 2. Set up (once, about 10 minutes)

```bash
git clone https://github.com/vaibhavvashishtha/s10-supervisor-agents-lab.git
cd s10-supervisor-agents-lab
git config --global user.name "Your Name"          # new VM only
git config --global user.email "you@example.com"   # new VM only
npm ci
npm run pin-sonnet       # lab VM: pins Claude Code to Sonnet on OpenRouter
npm run doctor           # ends with ALL GOOD
claude                   # then /status, then /exit
git switch -c build/$(whoami) origin/s10/demo-2-handoff   # start here, not on main
```

`origin/s10/demo-2-handoff` already has T-1001 and T-1002 (built in the demo), so you start at T-1003 with the gate at
4/7. On `main` nothing is built yet: the gate is 0/7, and T-1003 can't turn green there until T-1001 and T-1002 are
done. To build those two yourself, use `git switch -c build/$(whoami) origin/main` instead and take the cards in order.

## 3. The loop, for every task card

```bash
npm run task -- T-1003          # 1. set the boundary: never skip this, the hook needs it
claude                          # 2. paste the card's prompt (section 4)
#                                  3. read the plan Claude Code proposes; say yes or correct it
npm run check && npm run scope  # 4. tests + types, and still inside the card
npm run gate                    # 5. the gate row the card names turns ✓
git add -A && git commit -m "T-1003: guardrails on autonomous changes"   # 6. commit per card
```

Two terminals help: **T1** runs `npm run agents` (restart it after code changes: Ctrl+C, then again), **T2** runs
`claude` and the commands. Approvals are yours: type them in T2 yourself, e.g. `npm run approve -- CR-0001 --by Asha`.
Inside Claude Code, `!npm run approve …` also runs it as you; Claude Code itself is denied.

## 4. Paste-ready prompts

T-1001 and T-1002 are only for a branch that started from `main` (section 2).

**T-1001 · the supervisor decides**
```
Implement tasks/T-1001.md. Read the card and its reads: list first, then show me your plan in 5 bullets before
editing. triage() must stay a pure function. Write tests/agents/triage.test.ts first, one test per acceptance
criterion. Then run npm test and npm run scope.
```

**T-1002 · hand over over A2A**
```
Implement tasks/T-1002.md. delegate() in src/agents/supervisor/executor.ts must use ctx.peerUrl and ask() from
src/a2a/client.ts, pass traceId = the report id, and never throw if a delegate is down. Test with the factory on
random ports (see tests/gate/helpers.ts for how). Run npm test and npm run scope.
```

**T-1003 · guardrails**
```
Implement tasks/T-1003.md in src/agents/fix/guardrails.ts. Exact-path allowlist, protected files from package.json,
max files, max lines, and the eval only for drafts that passed those. Explain each check's detail string. Write
tests/agents/guardrails.test.ts with hand-made Sandboxed values. Run npm test, npm run scope, npm run gate.
```

**T-1004 · idempotency**
```
Implement tasks/T-1004.md. Key the supervisor on the report id (Ledger.get) and the Fix Builder on the defect
(ChangeStore.byDefect). A replay is an A2A message reply with replayOf, not a new task. Tests in
tests/agents/idempotency.test.ts. Run npm test, npm run scope and npm run gate.
```

**T-1005 · a new agent from the factory**
```
Implement tasks/T-1005.md. Start with npm run factory -- new resident-notifier notifier, then fill in the spec.
The executor returns a Notice (src/shared/contract.ts) with ids and outcomes only. Wire it with one registry line
and the supervisor spec's notify list: do not change the supervisor's code. Run npm run factory -- list, npm test,
npm run scope.
```

**T-1006 · the design review (the deliverable)**
```
Help me with tasks/T-1006.md. Read docs/s10/design-review.md and docs/s10/architecture.md. For each row, tell me
which command to run or which test or trace line to look at, then draft the row only from output we actually have.
Leave a row empty if there is no evidence yet. Leave Name and Owner for me. Edit only docs/s10/design-review.md,
then run npm run scope and npm run gate.
```

**Reviewing a change request before you approve it**
```
/review-cr CR-0001
```

## 5. What Claude Code may and may not do here

| May | May not (and what stops it) |
| --- | --- |
| Read anything except `.env` | Push (`deny: git push`) |
| Edit files in the current card's scope | Edit outside the card (hook, then `npm run scope`) or protected files (deny list) |
| Run tests, the gate, `npm run triage`, `trace`, `queue`, `eval` | Approve or reject anything (`deny: npm run approve / reject`) |
| Propose a design and wait for your yes | Change the gate, the circulars or the reports to make a check pass |

If Claude Code says it is blocked by the task boundary, that is the system working. Start a new card, or widen this one
on purpose, yourself:

1. Commit the work you have, then edit `scope:` in `tasks/T-100N.md`.
2. Commit the card on its own and say why: `git commit -m "T-100N: widen scope, because …" tasks/T-100N.md`.
3. Run `npm run task -- T-100N` again. Without this, `npm run scope` counts the card itself as out of scope. From here
   on it measures from this commit, so check the earlier work before step 1.

## 6. Where things are when you come back

- `npm run queue`: what was decided, what waits for a person, change requests.
- `npm run trace -- rev-0001`: one report across agents.
- `git log --oneline`: one commit per card.
- `.runs/` is run state, never committed. `npm run reset` clears it; `git restore data/` undoes applied changes.

## 7. Handing the session to someone else

Write three lines in your last commit message or in a note: the card you were on, what passes (`npm run gate`
output), and what is next. A new Claude Code session reads `CLAUDE.md`, the card, and that note; nothing else is needed.
