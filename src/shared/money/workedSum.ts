import type { Decimal } from './decimal'
import { dividedHalfAwayFromZero } from './numberRounding'

/** One amount of a sum, added or taken away, multiplied by a plain number and divided by another. */
export interface WorkedTerm<Cents extends number> {
  readonly minus: boolean
  readonly cents: Cents
  readonly times: Decimal
  readonly over: Decimal
}

/**
 * The terms added up exactly and rounded half away from zero to the cent once, at the end, so a third of 100.00 three
 * times makes 100.00 again. Null when a term divides by zero or less.
 */
export function workedSum<Cents extends number>(terms: readonly WorkedTerm<Cents>[]): Cents | null {
  if (terms.some((term) => term.over <= 0n)) return null
  let numerator = 0n
  let denominator = 1n
  for (const term of terms) {
    const scaled = BigInt(term.cents) * term.times * (term.minus ? -1n : 1n)
    numerator = numerator * term.over + scaled * denominator
    denominator *= term.over
  }
  return (Number(dividedHalfAwayFromZero(numerator, denominator)) + 0) as Cents
}
