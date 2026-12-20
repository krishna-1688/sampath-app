---
description: Run the task gate or the module gate from ROADMAP.md and report exactly what passed
---
Argument: `task` (default) or `module`. $ARGUMENTS

1. Read "The test gates" in `docs/ROADMAP.md`.
2. `task`: run `pnpm gate:task`, then the current task's **Done when** check. `module`: run `pnpm gate:module`, then
   every item in the current module's **Gate** list that can run here; list the manual checks I must do on the phone
   or tablet, as a numbered checklist.
3. Report each step as ✅ or ❌ with the command and the relevant output lines. Do not summarise a failure as a pass.
4. If anything fails: do not tick the roadmap. Propose a fix that starts with a failing test that shows the problem.
5. If everything passes for a task: commit `<type>(<scope>): … (<task id>)`, push, tick the task, update the status line.
   For a module: also open a PR to `main` (with `gh` if available, otherwise give me the compare URL), and after I merge,
   tag `gate-m<N>` and push the tag, then write "Gate M<N> passed" in `docs/SESSION_LOG.md`.
