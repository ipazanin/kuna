export const meta = {
  name: 'kuna-wave-end-check',
  description: 'Run a Kuna wave end check: full checks, figures, flows, design and correctness review, then one fix pass',
  whenToUse: 'Once per wave in the one-task-at-a-time drive, after every task of the wave is committed locally and before the push. Pass args { wave, base, repo, endcheck, scratch }.',
  phases: [
    { title: 'Check', detail: 'checks and figures, flows, design review, correctness review in parallel' },
    { title: 'Fix', detail: 'one fixer mends what blocks the push' },
  ],
}

const { wave, base, repo, endcheck, scratch } = args

const RULES = `You work in the Kuna repo at ${repo} on main, which holds the local commits of wave ${wave} since ${base}. Git is read-only for you: no add, commit, stash, reset, checkout, restore or worktree. Never copy, write, move or delete anything outside ${repo}, /tmp and the session scratchpad included. Your scratch output goes under ${scratch}/. The read-only copy of the owner's books is ${repo}/scratch.local/books, and you never write to it. Never run npm install or npm ci. No recursive or bulk deletes. Real figures, names and amounts from the owner's books never go into code, tests or your report. Browser checks need: export CHROME_PATH=$HOME/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome. A net::ERR_NETWORK_CHANGED in a browser run is this machine's network: rerun that flow alone before calling it a failure. Stop every server you start, by its port, and say so. Change files only with the Edit and Write tools, never through the shell (no cat > or >> with a heredoc, echo >, tee, sed -i, prettier --write, or a python or node one-off that writes), since a shell write stops the owner with a permission prompt. Never join clauses with a semicolon in prose you write. Read ${endcheck} first: per task of the wave it lists the flows, screens and widths to check, the points the correctness review must look at, the owner's decisions, and proposals you must not act on.`

const FINDINGS = {
  type: 'object',
  properties: {
    findings: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          issue: { type: 'string', description: 'issue number the finding belongs to, or "wave"' },
          where: { type: 'string', description: 'file:line, flow name or screen and width' },
          problem: { type: 'string' },
          fix: { type: 'string' },
          blocks_push: { type: 'boolean' },
        },
        required: ['issue', 'where', 'problem', 'fix', 'blocks_push'],
      },
    },
    ran: { type: 'string', description: 'what was run, with real outcomes and counts' },
    servers_stopped: { type: 'string' },
  },
  required: ['findings', 'ran', 'servers_stopped'],
}

phase('Check')
const lanes = [
  {
    key: 'checks',
    model: 'sonnet',
    prompt: `${RULES}\n\nRun, in this order: npm run check (lint, format, typecheck and the whole vitest suite), then npm run build. Then compute figures for the wave: ${repo}/scratch.local/drive/figs-at.sh ${repo} ${scratch}/figures-head, and diff every file against ${repo}/scratch.local/figures/base-${base}/ with diff -u. For each moved group, name the file and say which commit of the wave (git log ${base}..HEAD) explains it, or report it as blocks_push when nothing does. Never paste real figures into the report: for real-*.txt name only the group and the line labels that moved. Do not run build:fake or any browser flow, another lane does that. Each failure is a finding with blocks_push true.`,
  },
  {
    key: 'flows',
    model: 'sonnet',
    prompt: `${RULES}\n\nRun npm run build:fake once. Then run every visual and touch flow the end-check list names, at 360 and 1440 px (and the other widths it names), with --serve fake, one flow at a time, using --only. An --only name that matches nothing prints the names close to it: run those, and report the stale name with its current names as a finding with blocks_push false, since the list must name current flows. Find the options of scripts/visual-check.mjs and scripts/touch-check.mjs by reading them. After the named flows, run the whole visual check once without --only at --widths 360,640,1024,1440, in the background, which are the widths CI runs on a push (.github/workflows/deploy.yml). Split it with --shard as CI does, at most four shards at once. A rule such as rows opening nothing or a shot name used by two flows only shows in a full run, and a layout break at one width only shows at that width. After that, run the full touch check once without --only at --widths 360 (npm run check:touch -- --serve fake --widths 360), in the background, since it runs every flow in one shared page and a flow can break the flows after it, which --only runs miss. Report every failing screen or step of both full runs as blocks_push true, with the flow that ran just before it for the touch run. For each step a task says must fail on the base: run that flow once more in ${repo}/scratch.local/base-${base} (an exported copy of the base commit with node_modules linked, build:fake there first) and report whether it fails there as claimed. For each flow that fails at HEAD, also run it on the base copy and say whether it passes there. Screenshots go under ${scratch}/flows/. A flow that fails at HEAD is a finding with blocks_push true. A step that passes on the base when it should fail is a finding with blocks_push false.`,
  },
  {
    key: 'design',
    model: 'opus',
    agentType: 'design-reviewer',
    prompt: `${RULES}\n\nDesign review of the wave's visible changes: git log ${base}..HEAD and git diff ${base}..HEAD, and every screen the end-check list names. Check the leave-with-unsaved-changes question, Delete with Undo and the not-found states on new pages. Run npm run dev:fake -- --port 5391 for the fake books and KUNA_REAL_BOOKS_DIR=${repo}/scratch.local/books npm run dev:real -- --port 5392 for the owner's books. Look at each screen at 360 and 1440, English and Croatian, light and dark, with screenshots into ${scratch}/design/. Real-book screenshots stay there. Report each problem with blocks_push true only for a broken design rule, text cut or overlapping, or a control under 44 px on a phone.`,
  },
  {
    key: 'correctness',
    model: 'opus',
    prompt: `${RULES}\n\nCorrectness review of the wave: read git log ${base}..HEAD and each commit's diff (git show). For each commit, read the issue it names (gh issue view <n> --comments) and check the code does what the issue and its owner decisions ask, with no regressions, no unused code left behind, one owner per rule, and tests that would fail without the change. A page that replaces a dialog keeps every field, check, refusal and the one write with Undo the dialog had. Look hardest at the points the end-check list names for this review. Do not edit and do not run the full test suite. blocks_push is true only for a real bug or a failing check.`,
  },
]

const reports = await parallel(
  lanes.map(
    (lane) => () =>
      agent(lane.prompt, { label: `check:${lane.key}`, phase: 'Check', model: lane.model, agentType: lane.agentType, schema: FINDINGS }).then((report) =>
        report === null ? null : { lane: lane.key, ...report },
      ),
  ),
)

const done = reports.filter(Boolean)
const missing = lanes.map((lane) => lane.key).filter((key) => !done.some((report) => report.lane === key))
if (missing.length > 0) log(`No report from: ${missing.join(', ')}`)
const blocking = done.flatMap((report) => report.findings.filter((finding) => finding.blocks_push).map((finding) => ({ lane: report.lane, ...finding })))
log(`${blocking.length} findings block the push`)

phase('Fix')
let fixed = null
if (blocking.length > 0) {
  fixed = await agent(
    `${RULES}\n\nFix these findings from the wave end check on main, each in the narrowest way, following AGENTS.md and the .claude/rules files:\n${JSON.stringify(blocking, null, 2)}\n\nAfter fixing, run npm run lint, npm run format:check, npm run typecheck and npm run test:changed, and rerun only the specific flow or figure set each finding came from to show it passes now (build:fake first for a flow). Report per finding: fixed (files) or not fixed (why), the checks with real outcomes, a commit subject per issue in Kuna's plain-sentence style ending with (#n), and a separate list of proposals.`,
    { label: 'fix', phase: 'Fix', model: 'opus' },
  )
}

return { reports: done, missing, blocking, fixed }
