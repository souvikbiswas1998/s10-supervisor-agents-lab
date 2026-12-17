# Case: "The Queue That Outgrew Its Reviewers"

*State Pension Services and Sahayak are fictional. Continues Session 9.*

Sahayak went live after Session 9 with a source under every answer and a **Report a problem** button. Residents use
it: about **140 reports a day**. Two staff members check reports and clear about **40 a day**, so the queue grows by
about 100 a day and the promise on the receipt ("checked within 2 working days") is already broken.

Rohan Kulkarni, Sahayak's product owner, to Meera on Monday:

> "Most reports are the same three problems, or the answer was right. But some are real: State Pension Services
> issued new circulars last month and three answers are out of date. I need the real ones fixed this week, with the
> new circular cited, and I can't have a bot rewriting what we tell pensioners about money without one of us
> signing it."

## What we know from today's sample (data/reports/inbox.json, 20 reports, already redacted)

| Answer | Reports | What is really going on |
| --- | --- | --- |
| A-PAY payment dates | 4 | Out of date: Circular 29/2026 moves the March payment into March |
| A-DA dearness relief | 6 | Out of date: Circular 31/2026 pays the increase on time, without arrears (**money**) |
| A-BANK change of bank | 2 | Out of date: Circular 27/2026, one payment cycle, not one or two (reported as "unclear") |
| A-LC, A-TAX, A-FAM, A-ADDR, A-LATE | 7 | The answer matches current guidance (the tax circular is older than the page) |
| An old answer no longer served | 1 | Not in the approved set |

## The ask

1. A **Triage Supervisor** agent validates every report and approves, rejects or holds it for staff.
2. For approved reports, a **Fix Builder** agent autonomously builds the citation and sample data and prepares the
   change, without touching anything a person hasn't approved.
3. The two talk over **A2A**, so the next agent (a notifier, a translator) plugs in without a new integration.
4. Every agent comes from a spec through an **Agent Factory**.

## Expected outcome (Friday)

- 20 reports triaged: **1 approved by policy, 2 held for staff, 17 rejected** with a reason (9 duplicates linked to
  the first report, 7 not an error, 1 unknown answer).
- Staff touch **5 items instead of 20**: 2 decisions and 3 change requests.
- **3 change requests**, each with a citation and 2 sample questions, all guardrails passing, applied by a named person.
- `npm run eval`: **14/14** regression cases, **0 stale** answers (from 8/8 and 3 stale).
- Retries are safe (one change request per defect), every report has a trace, nothing reaches the working tree
  without a person.
