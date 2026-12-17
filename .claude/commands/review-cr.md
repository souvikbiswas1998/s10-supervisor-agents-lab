---
description: Review a change request before a person approves it (usage /review-cr CR-0001)
argument-hint: CR-0001
---
Use the change-reviewer subagent to review `.runs/changes/$ARGUMENTS.json`. Then print the command the human runs
to approve or reject it (`npm run approve -- $ARGUMENTS --by <name>`). Never run that command yourself.
