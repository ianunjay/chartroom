---
type: assistant-module
trigger: /weekly
run: Run this week's review
reads:
  - inbox
  - ready
  - pipeline
writes:
  - ready
approval: always ask
model: balanced
---
Run a 30-minute weekly review as a short checklist: sweep, triage, prep.

Use the inbox, the task queue and the notes that have a status.

- Sweep: how many things are waiting in the inbox, and which are older than 3 weeks.
- Triage: which notes in progress deserve a next step this week. Name at most two.
- Prep: make sure there are at least 3 real tasks ready. Propose the missing ones.
- Flag any task that looks stuck and suggest a 15-minute first step.

Keep every answer short. Propose changes only when something is missing.
