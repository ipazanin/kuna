/**
 * Writes scripts/support/visualShardTimes.json, the seconds each screen and flow of the visual check took in a CI run's
 * shards, added up over its widths, themes and modes. `--shard` deals the names by these, so every shard ends about together.
 * Take a green push run, since a nightly run checks more widths than a push.
 *   npm run shard-times -- <run id>
 */

import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const TIMES_FILE = new URL('./support/visualShardTimes.json', import.meta.url)

/**
 * The seconds per name in a visual check's output, from the `took=` that ends each screen's and flow's line. A screen's line
 * starts with its width's name and its own, and a flow's with its width's name, its mode and its own. A line of a CI log
 * starts with the job, the step and the time, which are left out.
 */
export function secondsByName(output) {
  const seconds = {}
  for (const line of output.split('\n')) {
    const printed = line.slice(line.lastIndexOf('\t') + 1).replace(/^﻿?\d{4}-\d\d-\d\dT\S+Z /, '')
    const parts = printed.match(/^(\S+(?: \S+)+) +\d+px {2}(scroll|errors)=.*\btook=(\d+(?:\.\d+)?)s$/)
    if (parts === null) continue
    const words = parts[1].split(' ')
    const name = parts[2] === 'scroll' ? words[1] : words[2]
    seconds[name] = (seconds[name] ?? 0) + Number(parts[3])
  }
  return seconds
}

function gh(...args) {
  return execFileSync('gh', args, { encoding: 'utf8', maxBuffer: 1 << 28 })
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const run = process.argv[2]
  if (run === undefined) throw new Error('Pass the id of a green push run of the deploy workflow')
  const { event, conclusion, jobs } = JSON.parse(gh('run', 'view', run, '--json', 'event,conclusion,jobs'))
  if (event !== 'push' || conclusion !== 'success') throw new Error(`Run ${run} is a ${event} run that ended ${conclusion}, and only a green push run measures the widths a push checks`)
  const totals = {}
  for (const job of jobs.filter((candidate) => candidate.name.startsWith('visual check --shard'))) {
    const measured = secondsByName(gh('run', 'view', '--job', String(job.databaseId), '--log'))
    if (Object.keys(measured).length === 0) throw new Error(`${job.name} printed no took= times, so run ${run} is older than the times`)
    for (const [name, seconds] of Object.entries(measured)) totals[name] = (totals[name] ?? 0) + seconds
  }
  if (Object.keys(totals).length === 0) throw new Error(`Run ${run} has no visual shard`)
  const rounded = Object.fromEntries(
    Object.keys(totals)
      .sort()
      .map((name) => [name, Math.round(totals[name])]),
  )
  writeFileSync(TIMES_FILE, `${JSON.stringify(rounded, null, 2)}\n`)
  console.log(`Wrote the times of ${Object.keys(rounded).length} names to ${fileURLToPath(TIMES_FILE)}`)
}
