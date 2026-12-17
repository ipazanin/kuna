import { describe, expect, it } from 'vitest'

import { closeNames, runSelection } from '../scripts/support/runSelection.mjs'

const NAMES = ['chat-receipt', 'chat-receipt-croatian', 'chat-receipts', 'chat-read', 'sidebar-fit', 'sidebar-fit-croatian']

/** The names a run with `--only only` takes, of NAMES. */
function takenWith(only: string): string[] {
  const selection = runSelection([360], ['http://localhost:4173/kuna/', '--only', only])
  return NAMES.filter((name) => selection.takes(name))
}

describe("the checks' --only", () => {
  it.each([
    ['chat-receipt', ['chat-receipt']],
    ['chat-receipt,sidebar-fit', ['chat-receipt', 'sidebar-fit']],
    ['chat-receipt*', ['chat-receipt', 'chat-receipt-croatian', 'chat-receipts']],
    ['chat-receipt-*', ['chat-receipt-croatian']],
    ['sidebar*,chat-read', ['chat-read', 'sidebar-fit', 'sidebar-fit-croatian']],
    ['chat', []],
  ])('takes exactly what --only %s names', (only, taken) => {
    expect(takenWith(only)).toEqual(taken)
  })

  it('names what nothing was called, and nothing once every name matched', () => {
    const selection = runSelection([360], ['--only', 'chat,sidebar*'])
    for (const name of NAMES) selection.takes(name)

    expect(selection.unmatched()).toMatch(/^--only named chat, which nothing of this run is called\./)
    const matched = runSelection([360], ['--only', 'chat-read,sidebar*'])
    for (const name of NAMES) matched.takes(name)
    expect(matched.unmatched()).toBeNull()
  })

  it('names only the names close to one nothing matched, for a name and for a prefix with *', () => {
    const selection = runSelection([360], ['--only', 'chat-reciept,sidebar-fat*'])
    for (const name of NAMES) selection.takes(name)

    expect(selection.unmatched()?.split('\n')).toEqual([
      '--only named chat-reciept, which nothing of this run is called. The names close to it are chat-receipt, chat-receipts, chat-receipt-croatian.',
      '--only named sidebar-fat*, which no name of this run starts with sidebar-fat. The names close to it are sidebar-fit, sidebar-fit-croatian.',
    ])
  })

  it('gives at most ten close names, the nearest first, and none far from the entry', () => {
    const names = ['loans-overview', ...Array.from({ length: 12 }, (_, index) => `spending-payee-${index + 10}`), 'spending-payee-page']

    const close = closeNames('spending-payee-x', names)

    expect(close).toHaveLength(10)
    expect(close).not.toContain('loans-overview')
    expect(closeNames('spending-payee-pag', names)[0]).toBe('spending-payee-page')
  })

  it.each([2, 3, 4])('splits names into %i unbroken stretches in their order that together take each name once', (parts) => {
    const stretches = Array.from({ length: parts }, (_, index) => [...runSelection([360], ['--shard', `${index + 1}/${parts}`]).shareInOrder(NAMES)])

    expect(stretches.flat()).toEqual(NAMES)
    expect(stretches.every((stretch) => stretch.length >= Math.floor(NAMES.length / parts))).toBe(true)
  })

  /** Each `--shard k/parts` share of `names`, dealt by `seconds`, as lists. */
  function dealt(names: readonly string[], seconds: Record<string, number>, parts: number): string[][] {
    return Array.from({ length: parts }, (_, index) => [...runSelection([360], ['--shard', `${index + 1}/${parts}`]).share(names, seconds)])
  }

  it('deals the longest name first, each into the share with the least time so far', () => {
    const shares = dealt(['e', 'd', 'c', 'b', 'a'], { a: 10, b: 8, c: 6, d: 5, e: 1 }, 2)

    // a 10 goes first, b 8 to the empty share, c 6 to b's 8, d 5 to a's 10, and e 1 to the 14 of b and c, below the 15 of a and d.
    expect(shares.map((share) => share.sort())).toEqual([
      ['a', 'd'],
      ['b', 'c', 'e'],
    ])
  })

  it('counts a name without a measured time as the median of the times', () => {
    const shares = dealt(['a', 'b', 'c', 'unmeasured'], { a: 10, b: 4, c: 2 }, 3)

    // The median is 4, so the unmeasured name goes after b into the third share, and c joins b on the first tie.
    expect(shares.map((share) => share.sort())).toEqual([['a'], ['b', 'c'], ['unmeasured']])
  })

  it.each([2, 7, 15])('deals every name into exactly one of %i shares, alike whatever order the names come in', (parts) => {
    const names = Array.from({ length: 40 }, (_, index) => `flow-${index}`)
    const seconds = Object.fromEntries(names.filter((_, index) => index % 3 !== 0).map((name, index) => [name, (index * 7) % 13]))

    const shares = dealt(names, seconds, parts)

    expect(shares.flat().sort()).toEqual([...names].sort())
    expect(dealt([...names].reverse(), seconds, parts)).toEqual(shares)
  })

  it('takes every name without --only', () => {
    const selection = runSelection([360], [])

    expect(NAMES.filter((name) => selection.takes(name))).toEqual(NAMES)
    expect(selection.limited).toBe(false)
  })
})
