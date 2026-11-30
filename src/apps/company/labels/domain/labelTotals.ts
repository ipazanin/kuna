import type { CivilDate } from '../../../../shared/calendar/civilDate'
import type { LedgerWindow } from '../../../../shared/calendar/ledgerWindow'
import { monthOf } from '../../../../shared/calendar/monthKey'
import type { MonthKey } from '../../../../shared/calendar/monthKey'
import { labelFigure, labelFigureAs, labelOrder } from '../../../../shared/categorising/domain/labels'
import type { Label, LabelFigure } from '../../../../shared/categorising/domain/labels'
import type { RecordId } from '../../../../shared/storage/domain/recordId'
import { categoryTotals } from '../../spending/domain/categoryTotals'
import type { CategoryTotal } from '../../spending/domain/categoryTotals'
import { bucketTotals } from '../../workbook/domain/bucketTotals'
import type { ProfitAndLoss } from '../../workbook/domain/bucketTotals'
import { itemIdOfRow } from '../../workbook/domain/splits'
import { bookingOfAdvance } from '../../workbook/domain/workbook'
import type { Booking, OwnerAdvance, Transaction } from '../../workbook/domain/workbook'

/** A label's figures, counted as the cash screens count profit and loss, over every part of a row that carries it. */
export interface LabelTotals {
  readonly label: Label
  readonly profitAndLoss: ProfitAndLoss
  /** The parts of rows and the advances that carry it, financing and neutral ones among them, which profit and loss counts nowhere, and a shared part once. */
  readonly parts: number
  /** The day of the newest part that carries it, or null for a label nothing carries. */
  readonly latest: CivilDate | null
}

/** The parts of the cash rows and the costs the owner paid privately that carry a label, in the order given. */
export interface LabelCarriers {
  readonly rows: readonly Transaction[]
  readonly advances: readonly OwnerAdvance[]
}

/** What a label counts in one month with a part that carries it, read the way the label leads. */
export interface LabelMonth {
  readonly month: MonthKey
  readonly figure: LabelFigure
}

/** One label as its page shows it: its figures, the one it leads with, each category of its profit and loss, its months that count any money newest first, and what carries it. */
export interface LabelSplit {
  readonly totals: LabelTotals
  readonly figure: LabelFigure
  readonly categories: readonly CategoryTotal[]
  readonly months: readonly LabelMonth[]
  readonly carriers: LabelCarriers
}

/** The cash rows' parts and the advances that carry the label. */
export function labelCarriers(cashRows: readonly Transaction[], advances: readonly OwnerAdvance[], itemLabels: ReadonlyMap<RecordId, readonly RecordId[]>, label: RecordId): LabelCarriers {
  return {
    rows: cashRows.filter((row) => itemLabels.get(itemIdOfRow(row))?.includes(label) ?? false),
    advances: advances.filter((advance) => advance.labels?.includes(label) ?? false),
  }
}

function bookingsOf(carriers: LabelCarriers): readonly Booking[] {
  return [...carriers.rows, ...carriers.advances.map(bookingOfAdvance)]
}

function totalsOf(label: Label, carriers: LabelCarriers): LabelTotals {
  const parts = new Set(carriers.rows.map(itemIdOfRow)).size + new Set(carriers.advances.map((advance) => advance.id)).size
  const latest = [...carriers.rows, ...carriers.advances].reduce<CivilDate | null>((newest, row) => (newest === null || row.date > newest ? row.date : newest), null)
  return { label, profitAndLoss: bucketTotals(bookingsOf(carriers)), parts, latest }
}

/**
 * Every label with what it counts over the cash rows and the costs the owner paid privately, each split row as its parts and a
 * shared row's or advance's private share as owner pay, as `withOwnerParts` lists them. An advance counts as the cost it books.
 * Labels nothing carries come first, then by the day of their newest part, newest first.
 */
export function labelTotals(
  cashRows: readonly Transaction[],
  advances: readonly OwnerAdvance[],
  itemLabels: ReadonlyMap<RecordId, readonly RecordId[]>,
  labels: readonly Label[],
): readonly LabelTotals[] {
  return labels.map((label) => totalsOf(label, labelCarriers(cashRows, advances, itemLabels, label.id))).sort(labelOrder)
}

/**
 * The label's figures, the same as `labelTotals` gives it, with each category of its profit and loss as Analysis counts one over
 * every month, and what it counts in each month a part carries it, read the way the whole label leads. A month whose parts
 * profit and loss counts nowhere, such as a repayment to the owner, is left out.
 */
export function labelSplit(
  cashRows: readonly Transaction[],
  advances: readonly OwnerAdvance[],
  itemLabels: ReadonlyMap<RecordId, readonly RecordId[]>,
  label: Label,
  window: LedgerWindow,
): LabelSplit {
  const carriers = labelCarriers(cashRows, advances, itemLabels, label.id)
  const totals = totalsOf(label, carriers)
  const figure = labelFigure(totals.profitAndLoss.income, totals.profitAndLoss.cost)
  const bookings = bookingsOf(carriers)
  const byMonth = new Map<MonthKey, Booking[]>()
  for (const booking of bookings) {
    const month = monthOf(booking.date)
    byMonth.set(month, [...(byMonth.get(month) ?? []), booking])
  }
  const months = [...byMonth]
    .sort(([one], [other]) => (one < other ? 1 : -1))
    .flatMap(([month, held]): LabelMonth[] => {
      const counted = bucketTotals(held)
      return counted.income === 0 && counted.cost === 0 ? [] : [{ month, figure: labelFigureAs(figure, counted.income, counted.cost) }]
    })
  return { totals, figure, categories: categoryTotals(bookings, { preset: 'all' }, window), months, carriers }
}
