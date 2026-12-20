import { describe, expect, it } from 'vitest'

import { DECIMAL_ONE, decimalOfNumber } from '../src/shared/money/decimal'
import { workedSum } from '../src/shared/money/workedSum'
import type { WorkedTerm } from '../src/shared/money/workedSum'

function term(cents: number, { minus = false, times = 1, over = 1 }: { minus?: boolean; times?: number; over?: number } = {}): WorkedTerm<number> {
  return { minus, cents, times: decimalOfNumber(times, 12)!, over: decimalOfNumber(over, 12)! }
}

describe('a sum the chat asks Kuna to work out', () => {
  it('adds and takes away amounts to the cent', () => {
    expect(workedSum([term(30_000), term(18_000, { minus: true })])).toBe(12_000)
    expect(workedSum([term(4_530), term(60_000)])).toBe(64_530)
  })

  it('divides an amount by a plain number, so half of 180.00 taken from 300.00 leaves 210.00', () => {
    expect(workedSum([term(30_000), term(18_000, { minus: true, over: 2 })])).toBe(21_000)
    expect(workedSum([term(18_000, { over: 2 })])).toBe(9_000)
  })

  it('multiplies an amount by a plain number', () => {
    expect(workedSum([term(1_250, { times: 3 })])).toBe(3_750)
    expect(workedSum([term(1_000, { times: 1.5 })])).toBe(1_500)
  })

  it('rounds a third of 100.00 half away from zero to 33.33, and two thirds to 66.67', () => {
    expect(workedSum([term(10_000, { over: 3 })])).toBe(3_333)
    expect(workedSum([term(10_000, { times: 2, over: 3 })])).toBe(6_667)
  })

  it('rounds once at the end, so three thirds of 100.00 make 100.00 and not 99.99', () => {
    expect(workedSum([term(10_000, { over: 3 }), term(10_000, { over: 3 }), term(10_000, { over: 3 })])).toBe(10_000)
  })

  it('rounds a half cent away from zero on either side', () => {
    // 0.05 / 2 is 0.025, which rounds to 0.03, and -0.025 to -0.03.
    expect(workedSum([term(5, { over: 2 })])).toBe(3)
    expect(workedSum([term(5, { minus: true, over: 2 })])).toBe(-3)
  })

  it('gives zero for nothing to add, and no sum for a term divided by zero', () => {
    expect(workedSum([])).toBe(0)
    expect(workedSum([{ minus: false, cents: 100, times: DECIMAL_ONE, over: decimalOfNumber(0, 12)! }])).toBeNull()
  })
})
