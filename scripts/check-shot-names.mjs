/**
 * Fails when two flows wrote the same screenshot file in different shards of a check. The shot index refuses that inside
 * one process, so this reads what every shard wrote. The folder holds one subfolder per shard, named
 * `shots-<check>-<number>`, with the `shots.json` that shard wrote. Each check has its own output folder, so the visual
 * and the touch check may use one file name without clashing, and the same flow in two shards is no clash.
 *   npm run check:shot-names -- <folder of shard folders>
 */

import { readdirSync, readFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const INDEX_FILE = 'shots.json'

/**
 * The files listed under more than one flow, from `shards` that each map a flow to its files. Each clash names the
 * file and the flows with the shard each came from.
 */
export function sharedShotFiles(shards) {
  const writers = new Map()
  for (const { shard, index } of shards) {
    for (const [flow, files] of Object.entries(index)) {
      for (const file of files) {
        const flows = writers.get(file) ?? new Map()
        flows.set(flow, [...(flows.get(flow) ?? []), shard])
        writers.set(file, flows)
      }
    }
  }
  return [...writers]
    .filter(([, flows]) => flows.size > 1)
    .map(([file, flows]) => ({ file, flows: [...flows].map(([flow, from]) => ({ flow, shards: [...new Set(from)] })) }))
    .sort((one, other) => one.file.localeCompare(other.file))
}

/** Every `shots.json` under `folder`, as its path relative to `folder`. */
function indexPaths(folder, from = folder) {
  return readdirSync(from, { withFileTypes: true }).flatMap((entry) => {
    const path = join(from, entry.name)
    if (entry.isDirectory()) return indexPaths(folder, path)
    return entry.name === INDEX_FILE ? [relative(folder, path)] : []
  })
}

/**
 * The clashes among the shard folders in `folder`, per check, so a file the touch check and the visual check both name
 * is not one clash. A shard folder is named `shots-<check>-<number>`, wherever its `shots.json` sits inside it.
 */
export function sharedShotFilesIn(folder) {
  const checks = new Map()
  for (const path of indexPaths(folder)) {
    const [shard] = path.split(sep)
    const check = /^shots-([a-z]+)-\d+$/.exec(shard)?.[1]
    if (check === undefined) throw new Error(`${path} is in a folder not named shots-<check>-<number>, so its check is unknown`)
    const index = JSON.parse(readFileSync(join(folder, path), 'utf8'))
    checks.set(check, [...(checks.get(check) ?? []), { shard, index }])
  }
  if (checks.size === 0) throw new Error(`No ${INDEX_FILE} under ${folder}, so no shard wrote a shot`)
  return [...checks].flatMap(([check, shards]) => sharedShotFiles(shards).map((clash) => ({ check, ...clash })))
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const folder = process.argv[2]
  if (folder === undefined) throw new Error('Pass the folder that holds the shard folders')
  const clashes = sharedShotFilesIn(folder)
  for (const { check, file, flows } of clashes) {
    const writers = flows.map(({ flow, shards }) => `${flow} (${shards.join(', ')})`).join(' and ')
    console.error(`${check} check: ${file} is listed under ${writers}`)
  }
  if (clashes.length > 0) process.exit(1)
  console.log('No shot file is listed under two flows')
}
