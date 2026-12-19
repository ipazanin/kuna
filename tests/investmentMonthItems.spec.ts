import { describe, expect, it } from 'vitest'

import { RECORDS_PER_PART, monthItems } from '../src/apps/investments/transactions/presentation/monthItems'
import { civilDate } from '../src/shared/calendar/civilDate'
import type { CivilDate } from '../src/shared/calendar/civilDate'

/** A day in each of the given months of 2026, as many times as asked, newest month first. */
function days(...counts: [number, number][]): CivilDate[] {
  return counts.flatMap(([month, count]) => Array.from({ length: count }, () => civilDate(2026, month, 15)))
}

describe('monthItems', () => {
  it('puts each month heading before its records as an item of its own', () => {
    const { items, months } = monthItems(days([10, 3], [9, 2]), (day) => day)
    expect(months).toBe(2)
    expect(items.map((item) => item.key)).toEqual(['month:2026-10', '2026-10:0', 'month:2026-09', '2026-09:0'])
    expect(items[0]).toMatchObject({ kind: 'heading', count: 3, row: 2 })
    expect(items[2]).toMatchObject({ kind: 'heading', count: 2, row: 6 })
  })

  it('cuts a busy month into parts of ten records, each pointing at the month heading', () => {
    const { items, headings } = monthItems(days([10, 2 * RECORDS_PER_PART + 4], [9, 1]), (day) => day)
    const parts = items.filter((item) => item.kind === 'part')
    expect(parts.map((part) => part.records.length)).toEqual([10, 10, 4, 1])
    expect(parts.map((part) => part.firstRow)).toEqual([3, 13, 23, 28])
    expect(headings).toEqual([0, 0, 0, 0, 4, 4])
  })

  it('opens a month with its first part and closes it with its last, except the last month of the list', () => {
    const { items } = monthItems(days([10, 12], [9, 2]), (day) => day)
    const parts = items.flatMap((item) => (item.kind === 'part' ? [{ opens: item.opensMonth, closes: item.closesMonth }] : []))
    expect(parts).toEqual([
      { opens: true, closes: false },
      { opens: false, closes: true },
      { opens: true, closes: false },
    ])
  })

  it('holds nothing for no records', () => {
    expect(monthItems([], (day: CivilDate) => day)).toEqual({ items: [], headings: [], months: 0 })
  })
})
