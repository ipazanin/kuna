import { describe, expect, it } from 'vitest'

import { limitMeter } from '../src/apps/spending/budgets/presentation/limitMeter'
import type { BudgetMonth, YearlyCost } from '../src/apps/spending/budgets/domain/budgetCarry'
import { ZERO, addMoney, subtractMoney } from '../src/shared/money/money'
import type { Money } from '../src/shared/money/money'
import { category } from './fixtures/spending'
import { euros, month } from './fixtures/ledger'

const SPENT = 'var(--chart-ink-muted)'
const OVER = 'var(--tone-negative)'
const TRACK = 'var(--chart-ghost)'
const DEBT = 'var(--chart-deemphasis)'

function limitWith(fields: { readonly limit: Money; readonly carriedIn?: Money; readonly spent: Money; readonly yearly?: YearlyCost }): BudgetMonth {
  const carriedIn = fields.carriedIn ?? ZERO
  const available = addMoney(fields.limit, carriedIn)
  return {
    category: category('Food').id,
    limit: fields.limit,
    carriedIn,
    available,
    spent: fields.spent,
    left: subtractMoney(available, fields.spent),
    unrated: 0,
    unratedCarried: 0,
    ...(fields.yearly === undefined ? {} : { yearly: fields.yearly }),
  }
}

const INSURANCE: YearlyCost = { amount: euros(600), due: month('2026-12'), paidEarly: false }

describe("a limit's bar for a month", () => {
  const cases = [
    {
      name: 'fills to what was spent and leaves the rest as a track while the limit holds',
      limit: limitWith({ limit: euros(120), spent: euros(55) }),
      parts: [
        { value: euros(55), colour: SPENT },
        { value: 0, colour: OVER },
        { value: euros(65), colour: TRACK },
      ],
      marker: null,
      caption: '€55.00 of €120.00',
    },
    {
      name: 'is full without an overspend when exactly the limit was spent',
      limit: limitWith({ limit: euros(120), spent: euros(120) }),
      parts: [
        { value: euros(120), colour: SPENT },
        { value: 0, colour: OVER },
        { value: 0, colour: TRACK },
      ],
      marker: null,
      caption: '€120.00 of €120.00',
    },
    {
      name: 'shows the overspend in the error tone and marks where the limit ran out',
      limit: limitWith({ limit: euros(120), spent: euros(150) }),
      parts: [
        { value: euros(120), colour: SPENT },
        { value: euros(30), colour: OVER },
        { value: 0, colour: TRACK },
      ],
      marker: euros(120),
      caption: '€150.00 of €120.00',
    },
    {
      name: 'shows a month with nothing spent as an empty bar of track',
      limit: limitWith({ limit: euros(120), spent: ZERO }),
      parts: [
        { value: 0, colour: SPENT },
        { value: 0, colour: OVER },
        { value: euros(120), colour: TRACK },
      ],
      marker: null,
      caption: '€0.00 of €120.00',
    },
    {
      name: 'shows the debt carried in as stripes before this month’s spending, with the marker at the start',
      limit: limitWith({ limit: euros(100), carriedIn: euros(-130), spent: euros(40) }),
      parts: [
        { value: euros(30), colour: DEBT, striped: true },
        { value: euros(40), colour: OVER },
      ],
      marker: ZERO,
      caption: '€40.00 spent, after €30.00 carried in over the limit',
    },
    {
      name: 'shows only the debt carried in when a month that starts below zero has spent nothing',
      limit: limitWith({ limit: euros(100), carriedIn: euros(-130), spent: ZERO }),
      parts: [
        { value: euros(30), colour: DEBT, striped: true },
        { value: 0, colour: OVER },
      ],
      marker: ZERO,
      caption: '€0.00 spent, after €30.00 carried in over the limit',
    },
    {
      name: 'shows what a yearly cost paid from what was set aside as spent against it',
      limit: limitWith({ limit: euros(50), carriedIn: euros(450), spent: euros(500), yearly: { ...INSURANCE, amount: euros(500) } }),
      parts: [
        { value: euros(500), colour: SPENT },
        { value: 0, colour: OVER },
        { value: 0, colour: TRACK },
      ],
      marker: null,
      caption: '€500.00 paid from €500.00 set aside',
    },
  ]

  it.each(cases)('$name', ({ limit, parts, marker, caption }) => {
    const meter = limitMeter(limit, 'Food')

    expect(meter.parts).toEqual(parts)
    expect(meter.marker).toBe(marker)
    expect(meter.caption).toBe(caption)
  })

  it('fills a yearly cost before its payment to what is set aside against the amount due', () => {
    const meter = limitMeter(limitWith({ limit: euros(50), carriedIn: euros(150), spent: ZERO, yearly: INSURANCE }), 'Insurance')

    expect(meter.parts).toEqual([
      { value: euros(200), colour: SPENT },
      { value: euros(400), colour: TRACK },
    ])
    expect(meter.marker).toBeNull()
    expect(meter.caption).toBe('€200.00 of €600.00 set aside')
  })

  it('names the category and what is left under a bar that holds', () => {
    const meter = limitMeter(limitWith({ limit: euros(120), spent: euros(55) }), 'Food')

    expect(meter.label).toBe('Food: €55.00 spent of €120.00 available')
    expect(meter.after).toBe('€65.00 left')
  })
})
