import { describe, expect, it } from 'vitest'

import { firstLinesOf } from '../src/shared/ui/clampedText'

const linesOf = (count: number): string => Array.from({ length: count }, (_, index) => `line ${index + 1}`).join('\n')

describe('the first lines of a raw text', () => {
  it('keeps a text of ten lines whole, also with a newline at its end', () => {
    expect(firstLinesOf(linesOf(10), 10, 400)).toBeNull()
    expect(firstLinesOf(`${linesOf(10)}\n`, 10, 400)).toBeNull()
  })

  it('cuts a text of eleven lines to its first ten', () => {
    expect(firstLinesOf(linesOf(11), 10, 400)).toBe(linesOf(10))
  })

  it('cuts a long first line to its first characters', () => {
    expect(firstLinesOf('a'.repeat(401), 10, 400)).toBe('a'.repeat(400))
    expect(firstLinesOf('a'.repeat(400), 10, 400)).toBeNull()
  })
})
