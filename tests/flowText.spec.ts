import { globSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

import { fragmentsAround, textHolds } from '../scripts/support/flowText.mjs'

describe("a flow's text check", () => {
  it('matches the whole text it is given, last word included', () => {
    expect(textHolds('Linked until 3 May 2027', 'Linked until')).toBe(true)
    expect(textHolds('Linked until 3 May 2027', 'Linked until 4 May')).toBe(false)
    expect(textHolds('Povezano do 3. svibnja', 'Povezano od')).toBe(false)
  })

  it('reads non-breaking spaces and runs of whitespace as one space', () => {
    expect(textHolds('Total  2,32 €', 'Total 2,32 €')).toBe(true)
    expect(textHolds('Keep these\n  days as they are', 'Keep these days')).toBe(true)
  })

  it('ignores whitespace around the text it is given', () => {
    expect(textHolds('The QR code says 1234', 'The QR code says ')).toBe(true)
  })

  it('runs on its own, so a flow can send it into the page', () => {
    const inPage = new Function(`return (${textHolds.toString()})`)() as typeof textHolds
    expect(inPage('Not booked yet', 'Not booked yet')).toBe(true)
  })
})

describe("a flow's fragment of a sentence", () => {
  it('lists the stretches with words around the placeholder, trimmed', () => {
    expect(fragmentsAround('Rent of \u0000 a month')).toEqual(['Rent of', 'a month'])
    expect(fragmentsAround('\u0000 to Cash')).toEqual(['to Cash'])
    expect(fragmentsAround('\u0000: the bank holds \u0000 as not booked').at(-1)).toBe('as not booked')
  })

  it('cuts at the placeholder it is given and has none for a sentence of only the placeholder', () => {
    expect(fragmentsAround('They hold 0 records and 1000 in all', '1000')).toEqual(['They hold 0 records and', 'in all'])
    expect(fragmentsAround('\u0000')).toEqual([])
  })

  it('is the only way a flow file cuts a sentence around a placeholder', () => {
    const root = join(import.meta.dirname, '..')
    const cutting = globSync('scripts/support/*.mjs', { cwd: root }).filter((file) => /\.split\(\s*(['"`]\\u0000['"`]|days\b)/.test(readFileSync(join(root, file), 'utf8')))

    expect(cutting).toEqual([])
  })

  it('is the only way a flow file cuts a sentence written with an empty value at its punctuation', () => {
    const root = join(import.meta.dirname, '..')
    const emptyValueSplit = /\((?:[^()]*,\s*)?''\)(?:\.\w+)*\.split\(/
    const cutting = globSync('scripts/support/*.mjs', { cwd: root }).filter((file) => emptyValueSplit.test(readFileSync(join(root, file), 'utf8')))

    expect(cutting).toEqual([])
  })

  it('names the placeholder through PLACEHOLDER, so no flow file writes it as an escape of its own', () => {
    const root = join(import.meta.dirname, '..')
    const writing = globSync('scripts/support/*.mjs', { cwd: root })
      .filter((file) => file !== 'scripts/support/flowText.mjs')
      .filter((file) => readFileSync(join(root, file), 'utf8').includes('\\u0000'))

    expect(writing).toEqual([])
  })
})
