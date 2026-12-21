/**
 * The options that limit the visual and the touch check to some screens, flows or steps and to some
 * widths, for a quick look while working. A run without them is the full check.
 *
 *   --only billing,owner   a name picks only what is called exactly that, and a name ending in * whatever starts with the rest, such as 'sidebar*' quoted for the shell
 *   --widths 360,1440      only these of the check's widths
 *   --shard 3/8            the third of eight shares of the checked names, so CI runs the shares side by side
 *   --every-theme          the dark and the light theme at every width, as a design review needs, not only at the widths that check both
 *   --classic-scrollbars   scrollbars that take a 15 px gutter, as Linux and Windows draw them, in place of hidden ones
 *   --serve fake           serves the fake build on a free port for the run and stops it after, in place of a base address
 */

import { parseArgs } from 'node:util'

import { servableBuild } from './servePreview.mjs'

/**
 * Reads the base address and the options from the command line, or from `args`. `widths` are the widths the check
 * knows, and a width it does not know stops the run.
 */
export function runSelection(widths, args = process.argv.slice(2)) {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      only: { type: 'string' },
      widths: { type: 'string' },
      shard: { type: 'string' },
      'every-theme': { type: 'boolean' },
      'classic-scrollbars': { type: 'boolean' },
      serve: { type: 'string' },
    },
  })
  const listOf = (text) =>
    (text ?? '')
      .split(',')
      .map((entry) => entry.trim())
      .filter((entry) => entry !== '')
  const only = values.only === undefined ? null : listOf(values.only)
  const chosenWidths = values.widths === undefined ? null : listOf(values.widths).map(Number)
  const unknownWidths = (chosenWidths ?? []).filter((width) => !widths.includes(width))
  const shardParts = values.shard?.match(/^(\d+)\/(\d+)$/)
  const shard = shardParts ? [Number(shardParts[1]), Number(shardParts[2])] : null
  const badShard = values.shard !== undefined && (shard === null || shard[0] < 1 || shard[0] > shard[1])
  const badServe = values.serve !== undefined && (!servableBuild(values.serve) || positionals.length > 0)
  if (unknownWidths.length > 0 || chosenWidths?.length === 0 || only?.length === 0 || badShard || badServe) {
    console.error(
      `--widths takes a comma-separated list of ${widths.join(', ')}, --only a comma-separated list of names, --shard a share and a count, like 3/8, and --serve fake in place of a base address.`,
    )
    process.exit(2)
  }
  const everyTheme = values['every-theme'] === true
  const matched = new Set()
  const seen = new Set()
  return {
    base: positionals[0] ?? 'http://localhost:4173/kuna/',
    /** The build the run serves itself, or null when it runs against `base`. */
    serve: values.serve ?? null,
    limited: only !== null || chosenWidths !== null || shard !== null,
    sharded: shard !== null,
    classicScrollbars: values['classic-scrollbars'] === true,
    /** Whether the run takes this width. */
    takesWidth: (width) => chosenWidths === null || chosenWidths.includes(width),
    /** Whether the run takes this theme at a width that checks only `pinned`, or both while `pinned` is undefined. */
    takesTheme(theme, pinned) {
      return everyTheme || pinned === undefined || theme === pinned
    },
    /** Whether the run takes what this name stands for. Every name asked about is remembered for `unmatched`. */
    takes(name) {
      seen.add(name)
      if (only === null) return true
      const entries = only.filter((candidate) => (candidate.endsWith('*') ? name.startsWith(candidate.slice(0, -1)) : name === candidate))
      for (const entry of entries) matched.add(entry)
      return entries.length > 0
    },
    /**
     * The names of this run's share of these, dealt by `seconds`, each name's measured time, so the shares end about together.
     * Every item of one name lands in the same share.
     */
    share(names, seconds) {
      const dealt = [...new Set(names)]
      return shard === null ? new Set(dealt) : dealByTime(dealt, seconds, shard[1])[shard[0] - 1]
    },
    /** The names of this run's share of these, as one unbroken stretch of them in their order, for steps that run in sequence. */
    shareInOrder(names) {
      const ordered = [...new Set(names)]
      if (shard === null) return new Set(ordered)
      const [part, parts] = shard
      return new Set(ordered.slice(Math.floor(((part - 1) * ordered.length) / parts), Math.floor((part * ordered.length) / parts)))
    },
    /** The `--only` names nothing was called, each with the names close to it, one sentence a line. */
    unmatched() {
      const missing = (only ?? []).filter((entry) => !matched.has(entry))
      if (missing.length === 0) return null
      return missing
        .map((entry) => {
          const unknown = entry.endsWith('*') ? `no name of this run starts with ${entry.slice(0, -1)}` : 'nothing of this run is called'
          const close = closeNames(entry, [...seen])
          return `--only named ${entry}, which ${unknown}.${close.length === 0 ? '' : ` The names close to it are ${close.join(', ')}.`}`
        })
        .join('\n')
    },
    /** What the run was limited to, for its last line. */
    summary: () =>
      [
        only === null ? '' : `--only ${only.join(',')}`,
        chosenWidths === null ? '' : `--widths ${chosenWidths.join(',')}`,
        shard === null ? '' : `--shard ${shard.join('/')}`,
        everyTheme ? '--every-theme' : '',
        values['classic-scrollbars'] === true ? '--classic-scrollbars' : '',
      ]
        .filter((part) => part !== '')
        .join(' '),
  }
}

/**
 * The names in `parts` shares: the longest first, each into the share with the least time so far, the first such share on a tie.
 * A name without a time in `seconds` counts as their median. Equal times go in name order, so every machine deals alike.
 */
function dealByTime(names, seconds, parts) {
  const measured = Object.values(seconds).sort((left, right) => left - right)
  const middle = Math.floor(measured.length / 2)
  const median = measured.length === 0 ? 1 : measured.length % 2 === 1 ? measured[middle] : (measured[middle - 1] + measured[middle]) / 2
  const timed = names.map((name) => ({ name, time: Object.hasOwn(seconds, name) ? seconds[name] : median })).sort((left, right) => right.time - left.time || (left.name < right.name ? -1 : 1))
  const shares = Array.from({ length: parts }, () => ({ names: new Set(), time: 0 }))
  for (const { name, time } of timed) {
    const least = shares.reduce((lowest, candidate) => (candidate.time < lowest.time ? candidate : lowest))
    least.names.add(name)
    least.time += time
  }
  return shares.map((dealt) => dealt.names)
}

/** How many names `closeNames` gives at most. */
const MOST_CLOSE_NAMES = 10

/**
 * The names closest to an `--only` entry nothing matched: those within a third of the entry's length in edits, and those sharing
 * its longest prefix when that prefix is at least half the entry, the fewest edits first. For an entry ending in *,
 * the edits are counted against as much of each name as the entry is long.
 */
export function closeNames(entry, names) {
  const prefixOnly = entry.endsWith('*')
  const stem = prefixOnly ? entry.slice(0, -1) : entry
  const ranked = [...new Set(names)].map((name) => ({
    name,
    edits: editDistance(stem, prefixOnly ? name.slice(0, stem.length) : name),
    prefix: sharedPrefixLength(stem, name),
  }))
  const longestPrefix = Math.max(0, ...ranked.map((candidate) => candidate.prefix))
  return ranked
    .filter((candidate) => candidate.edits <= stem.length / 3 || (candidate.prefix === longestPrefix && longestPrefix >= stem.length / 2))
    .sort((left, right) => left.edits - right.edits || right.prefix - left.prefix || left.name.localeCompare(right.name))
    .slice(0, MOST_CLOSE_NAMES)
    .map((candidate) => candidate.name)
}

/** The fewest letters to insert, delete or change to turn one text into the other. */
function editDistance(from, to) {
  let previous = Array.from({ length: to.length + 1 }, (_, index) => index)
  for (let row = 1; row <= from.length; row += 1) {
    const current = [row]
    for (let column = 1; column <= to.length; column += 1) {
      const changed = from[row - 1] === to[column - 1] ? 0 : 1
      current.push(Math.min(previous[column] + 1, current[column - 1] + 1, previous[column - 1] + changed))
    }
    previous = current
  }
  return previous[to.length]
}

/** How many letters the two texts share at their start. */
function sharedPrefixLength(left, right) {
  let length = 0
  while (length < left.length && length < right.length && left[length] === right[length]) length += 1
  return length
}
