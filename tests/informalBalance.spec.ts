import { describe, expect, it } from 'vitest'

import { informalBalanceOn, informalBalances, informalTotals, lastMovement, yourMoneyFrom } from '../src/apps/loans/informalLoans/domain/informalBalance'
import { civil, euros } from './fixtures/ledger'
import { informalLoan, movement } from './fixtures/loans'

describe("an informal loan's balance", () => {
  const loan = informalLoan()

  it('adds what is borrowed, in money or in kind, and takes off what is repaid, repaid in kind or forgiven, by date', () => {
    const movements = [
      movement(loan, '2026-05-10', 'borrowed', 300),
      movement(loan, '2026-03-15', 'repaid', 500),
      movement(loan, '2026-04-02', 'repaid-in-kind', 80),
      movement(loan, '2026-06-01', 'borrowed-in-kind', 45.5),
      movement(loan, '2026-07-01', 'forgiven', 200),
    ]

    // 3,000.00 − 500.00 − 80.00 + 300.00 + 45.50 − 200.00 = 2,565.50.
    expect(informalBalances(loan, movements).map((step) => [step.date, step.movement?.kind ?? null, step.balance / 100])).toEqual([
      ['2026-03-01', null, 3000],
      ['2026-03-15', 'repaid', 2500],
      ['2026-04-02', 'repaid-in-kind', 2420],
      ['2026-05-10', 'borrowed', 2720],
      ['2026-06-01', 'borrowed-in-kind', 2765.5],
      ['2026-07-01', 'forgiven', 2565.5],
    ])
    expect(lastMovement(movements)?.kind).toBe('forgiven')
    // Borrowed 300.00 + 45.50, repaid 500.00 + 80.00, forgiven 200.00.
    expect(informalTotals(movements, civil('2026-07-01'))).toEqual({ raised: euros(345.5), repaid: euros(580), forgiven: euros(200) })
  })

  it('leaves movements dated after the day out of the totals, as the balance on the day does', () => {
    const movements = [movement(loan, '2026-04-01', 'repaid', 500), movement(loan, '2026-09-01', 'repaid', 700), movement(loan, '2026-10-01', 'borrowed', 100)]
    const day = civil('2026-05-01')

    // Only the 500.00 repayment is dated by the day, so 3,000.00 − 500.00 = 2,500.00 is the balance.
    expect(informalTotals(movements, day)).toEqual({ raised: 0, repaid: euros(500), forgiven: 0 })
    expect(informalBalanceOn(loan, movements, day)).toBe(euros(2500))
  })

  it('raises the balance again when money is borrowed back, and reads below zero once the other side owes', () => {
    const movements = [movement(loan, '2026-04-01', 'repaid', 3000), movement(loan, '2026-04-20', 'borrowed', 250), movement(loan, '2026-05-01', 'repaid', 400)]

    // 3,000.00 − 3,000.00 = 0. Borrowing 250.00 back owes 250.00 again, and repaying 400.00 overpays by 150.00.
    expect(informalBalanceOn(loan, movements, civil('2026-04-01'))).toBe(0)
    expect(informalBalanceOn(loan, movements, civil('2026-04-30'))).toBe(euros(250))
    expect(informalBalanceOn(loan, movements, civil('2026-05-01'))).toBe(euros(-150))
  })

  it('owes the opening balance from the start day, nothing before it, and has no last movement without movements', () => {
    expect(informalBalanceOn(loan, [], civil('2026-02-28'))).toBe(0)
    expect(informalBalanceOn(loan, [], civil('2026-03-01'))).toBe(euros(3000))
    expect(lastMovement([])).toBeNull()
  })

  it('takes the last movement of a day in the order the file gives them', () => {
    const movements = [movement(loan, '2026-04-01', 'repaid', 100, 'first'), movement(loan, '2026-04-01', 'borrowed', 40, 'second')]

    expect(lastMovement(movements)?.id).toBe(movements[1]!.id)
  })
})

describe('what a movement did to your own money', () => {
  const kinds = ['borrowed', 'borrowed-in-kind', 'repaid', 'repaid-in-kind', 'forgiven'] as const

  it('brings money in when you borrow and sends it out when you repay, in money or in kind, on a loan you owe', () => {
    const loan = informalLoan({ direction: 'you-owe' })
    expect(kinds.map((kind) => yourMoneyFrom(loan, movement(loan, '2026-04-01', kind, 100)))).toEqual([euros(100), null, euros(-100), euros(-100), null])
  })

  it('sends money out when they borrow, in money or in kind, and brings it in when they repay, on a loan owed to you', () => {
    const loan = informalLoan({ direction: 'owed-to-you' })
    expect(kinds.map((kind) => yourMoneyFrom(loan, movement(loan, '2026-04-01', kind, 100)))).toEqual([euros(-100), euros(-100), euros(100), null, null])
  })
})
