import type { BudgetMonth } from './budgetCarry'
import { addDays } from '../../../../shared/calendar/civilDate'
import type { CivilDate } from '../../../../shared/calendar/civilDate'
import { firstDayOf, lastDayOf } from '../../../../shared/calendar/monthKey'
import type { MonthKey } from '../../../../shared/calendar/monthKey'
import { moneyParts } from '../../../../shared/money/decimal'
import { ZERO, addMoney, sumMoney } from '../../../../shared/money/money'
import type { Money } from '../../../../shared/money/money'
import type { RecordId } from '../../../../shared/storage/domain/recordId'

/** One day of a month on its monthly limits' pace. */
export interface PaceDay {
  readonly day: CivilDate
  /** What the monthly limits' categories spent from the first of the month to the end of the day, or null for a day still to come. */
  readonly spent: Money | null
  /** What an even pace has spent by the end of the day, reaching what the limits have available on the month's last day. Null when they have nothing available. */
  readonly pace: Money | null
}

/** How a month's spending on its monthly limits keeps to an even pace to what they have available together. */
export interface LimitPace {
  /** What the monthly limits have available together, carry included, which the even pace reaches on the month's last day. */
  readonly available: Money
  /** The last day counted so far: today in this month and the month's last day in a month gone by. */
  readonly through: CivilDate
  readonly spent: Money
  /** Where the even pace stands on that day, or null when the limits have nothing available, so no pace runs. */
  readonly pace: Money | null
  /** Every day of the month, the first to the last. */
  readonly days: readonly PaceDay[]
}

/**
 * The month's spending on its monthly limits day by day against an even pace to what they have available together. A yearly
 * cost stays out, since its money is set aside for its due month, as in `leftToSpend`. The pace splits the available amount
 * evenly over the month's days through `moneyParts`, so it reaches the whole amount on the last day. With nothing available
 * after the carry no pace runs, since any spending is already over. A limit carried in below zero lowers what the others
 * share, as it lowers what is left on the monthly limits. `spentOn` gives a
 * category's spending on one day, its children's included. Null without a monthly limit, or for a month that has not begun.
 */
export function limitPace(months: readonly BudgetMonth[], spentOn: (category: RecordId, day: CivilDate) => Money, month: MonthKey, today: CivilDate): LimitPace | null {
  const monthly = months.filter((entry) => entry.yearly === undefined)
  const first = firstDayOf(month)
  if (monthly.length === 0 || today < first) return null
  const last = lastDayOf(month)
  const through = today < last ? today : last
  const days: CivilDate[] = []
  for (let day = first; day <= last; day = addDays(day, 1)) days.push(day)
  const available = sumMoney(monthly.map((entry) => entry.available))
  const shares = moneyParts(
    available,
    days.map(() => 1n),
  )
  let spent = ZERO
  let even = ZERO
  const paced = days.map((day, index): PaceDay => {
    even = addMoney(even, shares[index]!)
    const pace = available > 0 ? even : null
    if (day > through) return { day, spent: null, pace }
    spent = addMoney(spent, sumMoney(monthly.map((entry) => spentOn(entry.category, day))))
    return { day, spent, pace }
  })
  const now = paced.find((entry) => entry.day === through)!
  return { available, through, spent: now.spent ?? ZERO, pace: now.pace, days: paced }
}
