import type { LedgerWindow } from '../../../../shared/calendar/ledgerWindow'
import { monthOf } from '../../../../shared/calendar/monthKey'
import type { MonthKey } from '../../../../shared/calendar/monthKey'
import { ZERO } from '../../../../shared/money/money'
import type { Money } from '../../../../shared/money/money'
import { categoryTotals, outsideProfitAndLossTotals } from '../../spending/domain/categoryTotals'
import type { Direction } from '../../workbook/domain/bucket'
import type { Booking } from '../../workbook/domain/workbook'

/** Where a category's money counts: in income or cost, outside profit and loss as financing, or nowhere, as a neutral or unclassified category. */
export type CategoryCounts = Direction | 'outside' | null

/** What a category counts in one month. */
export interface CategoryMonth {
  readonly month: MonthKey
  readonly amount: Money
}

/** A category's figure over every month and in each month that counts any money, newest first. */
export interface CategoryFigures {
  readonly counts: CategoryCounts
  /** Income and cost read positive in the usual case, and financing is signed as booked. Zero for a category that counts nowhere. */
  readonly total: Money
  readonly months: readonly CategoryMonth[]
}

const EVERY_MONTH = { preset: 'all' } as const

/** What the bookings count in the category, as Cost by category and the period review count it. */
function counted(bookings: readonly Booking[], slug: string, window: LedgerWindow): { readonly counts: CategoryCounts; readonly amount: Money } {
  const total = categoryTotals(bookings, EVERY_MONTH, window).find((held) => held.category === slug)
  if (total !== undefined) return { counts: total.direction, amount: total.amount.amount }
  const outside = outsideProfitAndLossTotals(bookings, EVERY_MONTH, window).find((held) => held.category === slug)
  return outside === undefined ? { counts: null, amount: ZERO } : { counts: 'outside', amount: outside.amount.amount }
}

/** The category's figure over every month of the bookings, and what it counts in each month, newest first, leaving out a month that counts nothing. */
export function categoryFigures(bookings: readonly Booking[], slug: string, window: LedgerWindow): CategoryFigures {
  const filed = bookings.filter((booking) => booking.category === slug)
  const { counts, amount } = counted(filed, slug, window)
  const byMonth = new Map<MonthKey, Booking[]>()
  for (const booking of filed) {
    const month = monthOf(booking.date)
    byMonth.set(month, [...(byMonth.get(month) ?? []), booking])
  }
  const months = [...byMonth]
    .sort(([one], [other]) => (one < other ? 1 : -1))
    .flatMap(([month, held]): CategoryMonth[] => {
      const inMonth = counted(held, slug, window)
      return inMonth.counts === null || inMonth.amount === ZERO ? [] : [{ month, amount: inMonth.amount }]
    })
  return { counts, total: amount, months }
}
