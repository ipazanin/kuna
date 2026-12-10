import { budgetMonths, limitMonthsOf } from '../../budgets/domain/budgetCarry'
import type { BudgetMonth, CategoryMonth, LimitMonth } from '../../budgets/domain/budgetCarry'
import { limitPace } from '../../budgets/domain/limitPace'
import type { LimitPace } from '../../budgets/domain/limitPace'
import { averageMonth, firstWholeMonthOf } from './averageMonth'
import type { AverageMonth } from './averageMonth'
import { categoryTrends } from './categoryTrends'
import type { CategoryTrend } from './categoryTrends'
import { countedRows } from './countedRow'
import { keptMoney } from './keptMoney'
import type { KeptMonth } from './keptMoney'
import { categoryTotal, monthTotals, rangeTotals } from './monthTotals'
import type { MonthTotals, RangeTotals } from './monthTotals'
import { spanBreakdown } from './spanBreakdown'
import type { Grouping, SpanBreakdown } from './spanBreakdown'
import { yearAgainstYear } from './yearAgainstYear'
import type { YearAgainstYear } from './yearAgainstYear'
import type { Category } from '../../workbook/domain/category'
import type { SpendingBook } from '../../workbook/domain/readSpendingBook'
import type { CivilDate } from '../../../../shared/calendar/civilDate'
import type { DateRange } from '../../../../shared/calendar/dateRange'
import { monthOf } from '../../../../shared/calendar/monthKey'
import type { MonthKey } from '../../../../shared/calendar/monthKey'
import type { RateBook } from '../../../../shared/money/rateBook'
import { ZERO } from '../../../../shared/money/money'
import type { RecordId } from '../../../../shared/storage/domain/recordId'

/** The book's figures at the rates in hand, each month's totals worked out once when first asked for. */
export interface SpendingFigures {
  totalsOf(month: MonthKey): MonthTotals
  /** Every limited category in the month, with its carry. */
  limitsIn(month: MonthKey): readonly BudgetMonth[]
  /** Every month of one category's limit up to the month, oldest first, each as `limitsIn` gives it. */
  limitMonthsOf(category: RecordId, last: MonthKey): readonly LimitMonth[]
  /** The month's spending on its monthly limits day by day against an even pace, counted up to the day. */
  limitPaceIn(month: MonthKey, day: CivilDate): LimitPace | null
  /** A span's money grouped one way. */
  breakdownOf(range: DateRange, grouping: Grouping): SpanBreakdown
  /** A category's average over the last whole months, and its month so far. With no category, what was spent. */
  averageOf(category: Category | null, day: CivilDate): AverageMonth
  /** A category's months of a year beside last year's. With no category, what was spent. */
  yearAgainstYearOf(category: Category | null, year: number, day: CivilDate): YearAgainstYear
  /** What each month kept and what it became. */
  keptIn(months: readonly MonthKey[]): KeptMonth[]
  /** Each spending category's trend over the whole months before the day's. */
  trendsOn(day: CivilDate): CategoryTrend[]
}

export function spendingFigures(book: Pick<SpendingBook, 'accounts' | 'transactions' | 'categories' | 'budgets' | 'items' | 'labels' | 'sharedCosts' | 'payees'>, rates: RateBook): SpendingFigures {
  const rows = countedRows(book, rates)
  const categories = new Map(book.categories.map((category) => [category.id, category]))
  const months = new Map<MonthKey, MonthTotals>()
  const totalsOf = (month: MonthKey): MonthTotals => {
    let totals = months.get(month)
    if (totals === undefined) {
      totals = monthTotals(rows, book.categories, month)
      months.set(month, totals)
    }
    return totals
  }
  const spentIn = (category: RecordId, month: MonthKey): CategoryMonth => {
    const limited = categories.get(category)
    if (limited === undefined) return { spent: ZERO, unrated: 0 }
    const { counted, unrated } = categoryTotal(totalsOf(month), limited)
    return { spent: counted, unrated }
  }
  const limitsIn = (month: MonthKey): BudgetMonth[] => budgetMonths(book.budgets, spentIn, month)
  const limitMonthsOfCategory = (category: RecordId, last: MonthKey): LimitMonth[] => limitMonthsOf(book.budgets, category, spentIn, last)
  const limitPaceIn = (month: MonthKey, day: CivilDate): LimitPace | null => {
    const monthRows = rows.filter((row) => monthOf(row.day) === month)
    const days = new Map<CivilDate, RangeTotals>()
    const totalsOn = (on: CivilDate): RangeTotals => {
      let totals = days.get(on)
      if (totals === undefined) {
        totals = rangeTotals(monthRows, book.categories, { from: on, to: on })
        days.set(on, totals)
      }
      return totals
    }
    return limitPace(
      limitsIn(month),
      (category, on) => {
        const limited = categories.get(category)
        return limited === undefined ? ZERO : categoryTotal(totalsOn(on), limited).counted
      },
      month,
      day,
    )
  }
  return {
    totalsOf,
    limitsIn,
    limitMonthsOf: limitMonthsOfCategory,
    limitPaceIn,
    breakdownOf: (range, grouping) => spanBreakdown(rows, book, range, grouping),
    averageOf: (category, day) => averageMonth(totalsOf, category, day, firstWholeMonthOf(rows)),
    yearAgainstYearOf: (category, year, day) => yearAgainstYear(rows, book.categories, totalsOf, category, year, day),
    keptIn: (months) => keptMoney(rows, book.categories, totalsOf, months),
    trendsOn: (day) => categoryTrends(totalsOf, book.categories, day, firstWholeMonthOf(rows)),
  }
}
