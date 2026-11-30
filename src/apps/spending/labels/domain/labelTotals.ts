import { countedRowOf } from '../../analytics/domain/countedRow'
import type { CountedRow } from '../../analytics/domain/countedRow'
import { keepsAnyPart, partTotals } from '../../analytics/domain/partTotals'
import type { KeepsPart, PartTotals } from '../../analytics/domain/partTotals'
import type { EntriesLine } from '../../sharedCosts/domain/sharedCostEntries'
import type { Category } from '../../workbook/domain/category'
import { monthOf } from '../../../../shared/calendar/monthKey'
import type { MonthKey } from '../../../../shared/calendar/monthKey'
import { labelFigure, labelFigureAs, labelOrder } from '../../../../shared/categorising/domain/labels'
import type { Label, LabelFigure } from '../../../../shared/categorising/domain/labels'
import type { RecordId } from '../../../../shared/storage/domain/recordId'

/** A label's figures, counted as Spending's month counts them, over every part that carries it. */
export interface LabelTotals extends PartTotals {
  readonly label: Label
}

/** What a label counts in one month with a part that carries it, read the way the label leads. */
export interface LabelMonth {
  readonly month: MonthKey
  readonly figure: LabelFigure
}

/** One label as its page shows it: its figures, the one it leads with, and its months that count any money, newest first. */
export interface LabelSplit {
  readonly totals: LabelTotals
  readonly figure: LabelFigure
  readonly months: readonly LabelMonth[]
}

/** Whether a part of a row carries the label. */
function carries(label: RecordId): KeepsPart {
  return (row, _part, place) => row.parts[place]!.labels.includes(label)
}

/**
 * Every label with what it counts, those no row carries first, then by the day of their newest row, newest first, and by name
 * within a day.
 */
export function labelTotals(rows: readonly CountedRow[], categories: readonly Category[], labels: readonly Label[]): readonly LabelTotals[] {
  const byId = new Map(categories.map((category) => [category.id, category]))
  const totals = labels.map((label): LabelTotals => ({ label, ...partTotals(rows, byId, carries(label.id)) }))
  return totals.sort(labelOrder)
}

/**
 * The label's figures, the same as `labelTotals` gives it, with what it counts in each month a row carries it, read the way the
 * whole label leads. A month whose parts count nowhere, such as a move between your accounts, is left out.
 */
export function labelSplit(rows: readonly CountedRow[], categories: readonly Category[], label: Label): LabelSplit {
  const byId = new Map(categories.map((category) => [category.id, category]))
  const keeps = carries(label.id)
  const totals: LabelTotals = { label, ...partTotals(rows, byId, keeps) }
  const figure = labelFigure(totals.income, totals.spent)
  const byMonth = new Map<MonthKey, CountedRow[]>()
  for (const row of rows) {
    if (!keepsAnyPart(row, byId, keeps)) continue
    const month = monthOf(row.day)
    byMonth.set(month, [...(byMonth.get(month) ?? []), row])
  }
  const months = [...byMonth]
    .sort(([one], [other]) => (one < other ? 1 : -1))
    .flatMap(([month, held]): LabelMonth[] => {
      const counted = partTotals(held, byId, keeps)
      return counted.income === 0 && counted.spent === 0 && counted.saved === 0 ? [] : [{ month, figure: labelFigureAs(figure, counted.income, counted.spent) }]
    })
  return { totals, figure, months }
}

/** Whether a row, an entry's or a shared cost's, has a part that carries the label, so Entries filtered to it and the label's page list it. */
export function holdsLabel(label: RecordId, categories: readonly Category[]): (row: CountedRow) => boolean {
  const byId = new Map(categories.map((category) => [category.id, category]))
  const keeps = carries(label)
  return (row) => keepsAnyPart(row, byId, keeps)
}

/** The lines of Entries with a part that carries the label, in the order given. */
export function labelEntryLines(lines: readonly EntriesLine[], label: RecordId, categories: readonly Category[]): EntriesLine[] {
  const holds = holdsLabel(label, categories)
  return lines.filter((line) => holds(line.kind === 'entry' ? countedRowOf(line.row) : line.entry.counted))
}
