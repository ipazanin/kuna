import { describe, expect, it } from 'vitest'

import { spendingFigures } from '../src/apps/spending/analytics/domain/spendingFigures'
import type { Budget } from '../src/apps/spending/workbook/domain/budget'
import { sumMoney } from '../src/shared/money/money'
import { civil, euros, month } from './fixtures/ledger'
import { RATES, ROWS, budget, spendingBook } from './fixtures/spending'

const MONTHLY = [budget(1, 'Food', '2026-10', 400), budget(2, 'Transport', '2026-10', 100)]

function figuresOf(budgets: readonly Budget[]) {
  return spendingFigures(spendingBook(ROWS, { budgets }), RATES)
}

function spentBy(days: readonly { readonly day: string; readonly spent: unknown }[], day: string): unknown {
  return days.find((entry) => entry.day === day)?.spent
}

describe("a month's pace on its monthly limits", () => {
  it('counts a month gone by to its last day, adding each day to the days before', () => {
    const pace = figuresOf(MONTHLY).limitPaceIn(month('2026-10'), civil('2026-11-05'))!

    expect(pace.days).toHaveLength(31)
    expect(pace.through).toBe('2026-10-31')
    expect(spentBy(pace.days, '2026-10-11')).toEqual(euros(0))
    // Groceries 350.00 on the 12th, then 90.00 eating out, 36.00 coffee and 89.50 fuel.
    expect(spentBy(pace.days, '2026-10-12')).toEqual(euros(350))
    expect(spentBy(pace.days, '2026-10-16')).toEqual(euros(476))
    expect(pace.spent).toEqual(euros(565.5))
  })

  it('ends on what the limits counted as spent in the month', () => {
    const figures = figuresOf(MONTHLY)
    const pace = figures.limitPaceIn(month('2026-10'), civil('2026-11-05'))!

    expect(pace.spent).toEqual(sumMoney(figures.limitsIn(month('2026-10')).map((limit) => limit.spent)))
  })

  it('splits what the limits have available evenly over the days, reaching all of it on the last day', () => {
    const pace = figuresOf(MONTHLY).limitPaceIn(month('2026-10'), civil('2026-11-05'))!

    expect(pace.available).toEqual(euros(500))
    // 500.00 over 31 days is 16.129 a day.
    expect(pace.days[0]!.pace).toEqual(euros(16.13))
    expect(pace.days[13]!.pace).toEqual(euros(225.81))
    expect(pace.days[30]!.pace).toEqual(euros(500))
  })

  it('counts this month up to the day and leaves the days still to come empty', () => {
    const pace = figuresOf(MONTHLY).limitPaceIn(month('2026-10'), civil('2026-10-14'))!

    expect(pace.through).toBe('2026-10-14')
    // 350.00 groceries and 90.00 eating out, against 500.00 × 14 ÷ 31.
    expect([pace.spent, pace.pace]).toEqual([euros(440), euros(225.81)])
    expect(spentBy(pace.days, '2026-10-15')).toBeNull()
    expect(pace.days.at(-1)!.pace).toEqual(euros(500))
  })

  it('runs to what is available after the carry, so an overspent month lowers the next pace', () => {
    // September carries 400.00 unspent into October, which then has 800.00 on Food.
    const pace = figuresOf([budget(1, 'Food', '2026-09', 400)]).limitPaceIn(month('2026-10'), civil('2026-11-05'))!

    expect(pace.available).toEqual(euros(800))
  })

  it('leaves a yearly cost out, since its money is set aside for its due month', () => {
    const yearly: Budget = { ...budget(3, 'Travel', '2026-10', 1_200), due: month('2027-03') }
    const pace = figuresOf([...MONTHLY, yearly]).limitPaceIn(month('2026-10'), civil('2026-11-05'))!

    expect(pace.available).toEqual(euros(500))
    expect(pace.spent).toEqual(euros(565.5))
  })

  it('runs no pace when the limits have nothing available after the carry, since any spending is already over', () => {
    // October spends 476.00 on Food against 100.00, so November carries in −376.00 and has −276.00 available.
    const overspent = figuresOf([budget(1, 'Food', '2026-10', 100)]).limitPaceIn(month('2026-11'), civil('2026-11-10'))!

    expect(overspent.available).toEqual(euros(-276))
    expect(overspent.pace).toBeNull()
    expect(overspent.days.every((entry) => entry.pace === null)).toBe(true)
  })

  it('has no pace without a monthly limit or before the month begins', () => {
    const yearly: Budget = { ...budget(3, 'Travel', '2026-10', 1_200), due: month('2027-03') }

    expect(figuresOf([yearly]).limitPaceIn(month('2026-10'), civil('2026-11-05'))).toBeNull()
    expect(figuresOf(MONTHLY).limitPaceIn(month('2026-11'), civil('2026-10-20'))).toBeNull()
  })
})
