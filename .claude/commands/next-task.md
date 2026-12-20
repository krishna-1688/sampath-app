---
description: Find the next roadmap task, check its open questions, and propose a tests-first plan before coding
---
1. Read `docs/ROADMAP.md`: the status line, "The test gates", and the first unchecked task of the current module.
   If the previous module's gate is not marked passed in `docs/SESSION_LOG.md`, the next job is that gate, not a new task.
2. Read the last 3 entries of `docs/SESSION_LOG.md`. If an entry lists open issues or a failing test, that comes first.
3. Run `git status`, `git branch --show-current` and `git log --oneline -3`. If there are uncommitted changes, or the
   branch is not this module's branch, tell me before doing anything else.
4. Say: "Task <id>: <title>", its Goal and its Done-when.
5. Read everything in the task's **Depends on**: ARCHITECTURE sections, DECISIONS entries, the named spec sections and
   design screens, and `docs/OPEN_QUESTIONS.md`. List each open question the task touches and whether it is answered.
   If an unanswered question blocks the task, say which part is blocked and ask me; do not guess an answer.
6. List anything in the docs that is unclear, missing (for example a number nobody has given) or contradictory, as
   short questions with the options you see. Do not fill gaps yourself.
7. Propose the plan, in this order:
   a. The tests you will write first (from "Tests first", plus any edge case you think is missing; mark additions).
   b. The files you will create or change (must stay inside the task's **Files**; if not, say why).
   c. Migrations / RPCs / Edge Functions, if any.
   d. How you will show the tests failing before the implementation.
   e. The Done-when command and the output you expect.
8. Wait for my approval before editing any file.
$ARGUMENTS
