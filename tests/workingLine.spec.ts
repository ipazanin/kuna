import { describe, expect, it } from 'vitest'

import type { FigureAmount, WorkedOperand } from '../src/shared/ai/domain/chatRefs'
import { workingLine } from '../src/shared/ai/presentation/workingLine'
import { accountMoneyFromCents } from '../src/shared/money/accountMoney'
import { EURO, currencyCodeOf } from '../src/shared/money/currencyCode'
import { moneyFromCents } from '../src/shared/money/money'

const euros = (cents: number): FigureAmount => ({ of: 'app', cents: moneyFromCents(cents), currency: EURO })

function operand(amount: FigureAmount, changes: Partial<Omit<WorkedOperand, 'amount'>> = {}): WorkedOperand {
  return { minus: false, amount, times: null, over: null, ...changes }
}

describe('the working a card shows under a figure the chat worked out', () => {
  it('writes the amounts with the signs between them and the plain numbers they were divided or multiplied by', () => {
    expect(workingLine([operand(euros(30_000)), operand(euros(18_000), { minus: true })])).toBe('€300.00 − €180.00')
    expect(workingLine([operand(euros(1_000), { times: 1.5 }), operand(euros(250))])).toBe('€10.00 × 1.5 + €2.50')
  })

  it('brackets an amount with a factor after another amount, so reading left to right divides before taking it away', () => {
    expect(workingLine([operand(euros(30_000)), operand(euros(18_000), { minus: true, over: 2 })])).toBe('€300.00 − (€180.00 ÷ 2)')
    expect(workingLine([operand(euros(30_000)), operand(euros(-18_000), { minus: true, over: 2 })])).toBe('€300.00 − (−€180.00 ÷ 2)')
  })

  it('starts with a minus when the first amount is taken away', () => {
    expect(workingLine([operand(euros(18_000), { minus: true, over: 2 })])).toBe('−€180.00 ÷ 2')
  })

  it('puts an amount below zero in brackets after a sign, so two signs never meet', () => {
    expect(workingLine([operand(euros(-60_000)), operand(euros(-50_000), { minus: true })])).toBe('−€600.00 − (−€500.00)')
    expect(workingLine([operand(euros(-60_000), { minus: true })])).toBe('−(−€600.00)')
  })

  it("writes an account's amounts in the account's currency", () => {
    const dollars = (cents: number): FigureAmount => ({ of: 'account', cents: accountMoneyFromCents(cents), currency: currencyCodeOf('USD')! })
    expect(workingLine([operand(dollars(5_000), { times: 2 })])).toBe('$50.00 × 2')
  })
})
