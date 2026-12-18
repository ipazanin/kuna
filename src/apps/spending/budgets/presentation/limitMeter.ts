import type { BudgetMonth } from '../domain/budgetCarry'
import { words } from './words'
import { monthLabel } from '../../../../shared/calendar/monthLabel'
import { negateMoney } from '../../../../shared/money/money'
import type { Money } from '../../../../shared/money/money'
import { formatMoney } from '../../../../shared/money/moneyFormat'
import type { MeterPart } from '../../../../shared/ui/ProgressMeter.vue'

/** What was spent, in one neutral mark on every bar, so a category's own colour never reads as over. */
const SPENT = 'var(--chart-ink-muted)'

/** One limit's bar for a month: its parts, where the limit ran out, and its words. */
export interface LimitMeter {
  readonly parts: readonly MeterPart[]
  /** Where the limit ran out on a bar gone over, at the start when nothing was available as the month began, or null while it holds. */
  readonly marker: number | null
  /** What the bar shows in a line, such as €55.00 of €120.00. */
  readonly caption: string
  /** The bar read out, which names the category. */
  readonly label: string
  /** The line under the bar while the limit holds: what is left, or the month a yearly cost is due. */
  readonly after: string
}

/**
 * What was spent within what is available, any overspend in the error tone, and what is left as a track. A month that starts
 * below zero shows the debt it carried in as striped grey before this month's spending, so a month with nothing spent yet never
 * reads as a full bar of spending.
 */
function meterParts(limit: BudgetMonth): MeterPart[] {
  if (limit.available < 0) {
    return [
      { value: -limit.available, colour: 'var(--chart-deemphasis)', striped: true },
      { value: Math.max(limit.spent, 0), colour: 'var(--tone-negative)' },
    ]
  }
  return [
    { value: Math.max(Math.min(limit.spent, limit.available), 0), colour: SPENT },
    { value: Math.max(-limit.left, 0), colour: 'var(--tone-negative)' },
    { value: Math.max(limit.left, 0), colour: 'var(--chart-ghost)' },
  ]
}

/** A yearly cost before its payment: what is set aside against the amount due, the rest still to set aside as a track. */
function setAsideParts(limit: BudgetMonth, due: Money): MeterPart[] {
  return [
    { value: Math.max(limit.available, 0), colour: SPENT },
    { value: Math.max(due - Math.max(limit.available, 0), 0), colour: 'var(--chart-ghost)' },
  ]
}

/**
 * A limit's bar for a month, filled to what it spent in a neutral mark and any overspend in the error tone. A yearly cost before
 * its payment fills to what is set aside against the amount due.
 */
export function limitMeter(limit: BudgetMonth, category: string): LimitMeter {
  const spent = formatMoney(limit.spent)
  const available = formatMoney(limit.available)
  if (limit.yearly !== undefined && limit.spent <= 0) {
    const due = formatMoney(limit.yearly.amount)
    return {
      parts: setAsideParts(limit, limit.yearly.amount),
      marker: null,
      caption: words.meters.setAsideOf(available, due),
      label: words.meters.meterSetAside(category, available, due),
      after: words.meters.dueIn(monthLabel(limit.yearly.due)),
    }
  }
  const debt = limit.available < 0 ? formatMoney(negateMoney(limit.available)) : null
  return {
    parts: meterParts(limit),
    marker: limit.left < 0 ? Math.max(limit.available, 0) : null,
    caption: limit.yearly !== undefined ? words.meters.paidFromSetAside(spent, available) : debt === null ? words.meters.spentOf(spent, available) : words.meters.spentAfterDebt(spent, debt),
    label: debt === null ? words.meters.meter(category, spent, available) : words.meters.meterAfterDebt(category, spent, debt),
    after: words.meters.left(formatMoney(limit.left)),
  }
}
