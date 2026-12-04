import { describe, expect, it } from 'vitest'

import { moneyFromCents } from '../src/shared/money/money'
import { typedAmount } from '../src/shared/money/typedAmount'
import { givenParts, restIsOver, restOfFields, splitField, sumOfFields } from '../src/shared/ui/splitFields'

describe('the fields of a split', () => {
  it('leaves the rest what the typed amounts do not take, counting a blank amount as nothing', () => {
    const fields = [splitField('20.00', 'food', '', false), splitField('', 'home', '', false), splitField('', 'fun', '', true)]
    expect(restOfFields(moneyFromCents(4_530), fields, typedAmount)).toBe(2_530)
  })

  it('reads a rest below zero once the amounts pass the whole', () => {
    const fields = [splitField('50.00', 'food', '', false), splitField('', 'fun', '', true)]
    expect(restOfFields(moneyFromCents(4_530), fields, typedAmount)).toBe(-470)
  })

  it('shows a rest of nothing as over only once Save was tried', () => {
    expect(restIsOver(0, false)).toBe(false)
    expect(restIsOver(-470, false)).toBe(false)
    expect(restIsOver(0, true)).toBe(true)
    expect(restIsOver(2_530, true)).toBe(false)
    expect(restIsOver(null, true)).toBe(false)
  })

  it('gives the split rule each amount and the rest in their places', () => {
    const fields = [splitField('', 'fun', '', true), splitField('15.30', 'home', 'Soap', false)]
    expect(givenParts(fields, typedAmount)).toEqual(['rest', 1_530])
  })

  it('gives nothing while an amount does not read', () => {
    const fields = [splitField('twelve', 'food', '', false), splitField('', 'fun', '', true)]
    expect(givenParts(fields, typedAmount)).toBeNull()
  })

  it('adds up the typed amounts for a whole that follows them, counting a blank amount as nothing', () => {
    const fields = [splitField('2.00', 'food', '', false), splitField('', 'fun', '', false), splitField('1.25', 'home', '', false)]
    expect(sumOfFields(fields, typedAmount)).toBe(325)
  })
})
