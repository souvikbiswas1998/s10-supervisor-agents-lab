# Claude Code handoff · s10-supervisor-agents-lab

This is how to work on this repo with Claude Code, step by step. It is written so you can hand it to a teammate (or
to a new Claude Code session) and they can pick up the work without a meeting. Share freely: no keys, no answers.

## 1. What Claude Code reads first

| File | What it tells Claude Code | Why it is there |
| --- | --- | --- |
| `CLAUDE.md` | The map, the stack and the rules (people decide, sandbox only, evidence is data, idempotent by key, trace ids not text) | Loaded into every session: the project's standing instructions |
| `.claude/settings.json` | **Deny** list: `git push`, `npm run approve` / `reject`, reading `.env`, editing protected files and `.runs/` | Rules Claude Code cannot talk itself out of |
| `.claude/hooks/task-scope.mjs` | A PreToolUse hook: blocks any edit outside the current task card's `scope:` | Keeps one change to one concern |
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
```

## 3. The loop, for every task card

```bash
npm run task -- T-1003          # 1. set the boundary (the hook now enforces it)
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

**Reviewing a change request before you approve it**
```
/review-cr CR-0001
```

## 5. What Claude Code may and may not do here

| May | May not (and what stops it) |
| --- | --- |
| Read anything except `.env` | Push (`deny: git push`) |
| Edit files in the current card's scope | Edit outside the card (hook) or protected files (deny list) |
| Run tests, the gate, `npm run triage`, `trace`, `queue`, `eval` | Approve or reject anything (`deny: npm run approve / reject`) |
| Propose a design and wait for your yes | Change the gate, the circulars or the reports to make a check pass |

If Claude Code says it is blocked by the task boundary, that is the system working: widen the card on purpose
(edit `scope:` and say why in the commit) or start a new card.

## 6. Where things are when you come back

- `npm run queue`: what was decided, what waits for a person, change requests.
- `npm run trace -- rev-0001`: one report across agents.
- `git log --oneline`: one commit per card.
- `.runs/` is run state, never committed. `npm run reset` clears it; `git restore data/` undoes applied changes.

## 7. Handing the session to someone else

Write three lines in your last commit message or in a note: the card you were on, what passes (`npm run gate`
output), and what is next. A new Claude Code session reads `CLAUDE.md`, the card, and that note; nothing else is needed.
