---
name: drive-feature
description: Drive a Kuna issue from plan to deploy with Opus agents and workflows, with the owner asked only for decisions. Use when asked to drive, build or finish a feature or a batch of issues on your own.
---

# Drive a feature

The lead keeps decisions, Git, integration and review. Agents research, build and review in narrow lanes. The owner is asked only for business decisions and for what `AGENTS.md` and the owner's rules reserve. The `github` skill says how an issue and a commit look.

## Ledger

Keep the drive's state in the project memory file `drive-ledger.md`: each issue and stage, its worktree, its base SHA, what is done and the next step. Update it after every step that changes state. A session that dies leaves the next one a ledger and committed lane branches, not uncommitted worktrees.

## Scratch

Every scratch file, screenshot, brief and report goes under the gitignored `scratch.local/` folder at the repo root. The lead and every agent never copy, write or delete anything outside the repo, the session scratchpad and `/tmp` included. Each brief says so.

Agents change files only with the Edit and Write tools, never through the shell (`cat >>` with a heredoc, `echo >`, `tee`, `sed -i`, or a python or node one-off that writes), since a shell write stops the owner with a permission prompt. Bash is for checks and reads. Each brief says so.

## Steps

1. **Research.** Up to four read-only agents in disjoint lanes, such as domain, screens, chat and law (with the `law-research` skill). Check their key claims yourself.
2. **Plan.** Run `.claude/workflows/plan-feature.js` with the issue numbers. Each plan goes into its issue body with stages, the files each stage touches and the clashes with other open work. Bring every owner decision of the batch as one picker per decision, each with a concrete euro example and a recommendation. Record the answers on the issues.
3. **Waves.** Run `.claude/workflows/build-wave.js` with up to four lanes and a read-only scratch copy of the real books, so the design review runs on them too. Push main first and create each lane's worktree yourself at the pushed SHA, so no agent builds on a stale base. For every lane that changes something a person sees, take before shots of the screens it names in a clean detached worktree at that SHA, with its visual flows at 360, 640, 1024 and 1440 px, into `<scratch>/before/<lane>/`, before the builders start. Builders and reviewers compare against that folder. Lanes that touch the same files go in different waves. Every wave carries at least one open `tech-debt` issue as a lane of its own, picked from those that touch the wave's files, or the oldest one when none does. Each lane builds, takes screenshots when something visible changes, gets reviewed (`design-reviewer` for anything a person sees, a correctness reviewer always, a domain reviewer for money, law and models) and fixed in the same run.
4. **Commit the lanes.** Commit each finished lane on its own branch at once, so a dead session loses nothing.
5. **Integrate.** Bring lanes onto main one at a time in a fixed order, with conflicts resolved by the lead. Then run once on main: `npm run check`, the one full local test run, since lanes meet here for the first time, both builds and `npm run check:figures` against the previous main, on the fake sets and the copy of the real books. Leave the visual and touch runs to CI, whose deploy waits on them, and fix forward when one fails. Shared budgets, such as the chat's instructions, are checked here, since two lanes can each fit alone.
6. **Real data.** Run the figure digest on the read-only copy of the owner's books in `scratch.local/books`. If it is missing or stale, ask the owner for a fresh copy. Only the groups a commit names may move. Never write to that copy or to the real files, and keep real figures out of issues and commits.
7. **Push and deploy.** Push to `origin/main` and watch the run with `gh run watch <id> --exit-status`. Do not push again while a run is red, since each push cancels the one before. Fix forward with a new commit. Close each issue whose work is complete once the deploy is green.
8. **Clean up.** Leave the machine as the wave found it, then bring the batch's out-of-scope proposals to the owner as one picker: create, drop or merge into an existing issue.
   - Each builder and reviewer stops every server it started, by its port, and says so in its report. A check run with `--serve fake` stops its own.
   - A reviewer that ran the real books removes its real-book screenshots once the lead has read the findings.
   - Each lane ends with `npm run check:leftovers` in its worktree, and what it lists is removed before the lane reports.
   - After integration, remove each lane's worktree, its branch and its `node_modules` link, and move the wave's scratch folder under `scratch.local/` to the trash with `trash <path>`. `scratch.local/books` stays.
   - Nothing is removed with a recursive `rm`. A folder goes through `trash` or the scripts' own code, such as `npm run clean`.
   - Kuna runs no container. A check that ever needs one starts it with `--rm` or through Testcontainers with Ryuk on, labels it `kuna`, and stops it and its volumes in `finally`, with `docker compose down -v` for a compose file. A sweep removes only what is labelled `kuna`, and nothing runs `docker system prune` or touches a container Kuna did not start.

## One task at a time

When the owner asks for the waves in `#257` run one task at a time, this replaces steps 3 to 5.

1. **Build.** Take the wave's tasks in the order `#257` gives, one builder agent each on main, never two at once. Use the strongest tier for features, domain, design and law, and a lighter tier for small tech debt. Builders run only lint, format, typecheck, `test:changed` and the cross-cutting specs their task touches, and report what the end check must look at.
2. **Commit.** The lead reruns those checks itself and commits the task locally. Read the vitest output for failed tests before committing, and never filter it through `grep` in the same command as the commit.
3. **Notes.** Keep `scratch.local/drive/wave<n>-endcheck.md` as the wave goes: per task its flows, screens and widths, what the correctness review must look at, owner decisions, figures expected to move, and proposals.
4. **Base figures.** Export the wave's base with `git archive <base> | tar -x -C scratch.local/base-<sha>`, link `node_modules` into it, and run the figure digest there for each fake set and the copy of the real books on two dates, into `scratch.local/figures/base-<sha>/`. The local `scratch.local/drive/figs-at.sh <root> <out>` does this.
5. **End check.** Run `.claude/workflows/wave-end-check.js` with `{ wave, base, repo, endcheck, scratch }`. It runs the full checks and figures, the named flows plus a full visual and a full touch run, a design review and a correctness review, then one fixer. The full runs take hours. Rerun every check the fixer reports yourself and commit its fixes per issue.
6. **Push.** Push once per wave, watch CI in the background with `gh run watch <id> --exit-status -i 90`, and close the issues only when `gh run view <id> --json conclusion` says `success`. Then update `#257`, trash the wave's scratch and bring the proposals as pickers.

Lessons from earlier waves:

- A flow that changes `localStorage` on the shared touch page restores it, and a local rerun includes the flows that run after it.
- A page that replaces a dialog moves the flows that drove the dialog in the same task, or the full touch run fails at the end.
- `gh run watch` can exit early on the API rate limit, so read the conclusion before closing anything.

## Stop and ask

- A change to an aggregate boundary, root identity, table ownership or which record owns a collection.
- A lint rule loosened, an exemption added or a file added to `scripts/lint-baseline.json`.
- A tax or law reading that `docs/law` and its sources do not settle.
- A destructive Git or file operation, or anything that would touch the owner's real files.
