import { categoriesOfRow } from './rowSide'
import type { EuroRow } from '../../rates/domain/euroRows'
import type { EntriesLine } from '../../sharedCosts/domain/sharedCostEntries'
import type { Category } from '../../workbook/domain/category'
import type { SharedCost } from '../../workbook/domain/sharedCost'

/** Whether an entry or a shared cost is filed under a category. */
export interface FiledUnder {
  readonly row: (row: Pick<EuroRow, 'items'>) => boolean
  readonly sharedCost: (sharedCost: Pick<SharedCost, 'category'>) => boolean
}

/**
 * What a category takes: an entry with a part filed under it, a group's children included, and a shared cost filed under it. The
 * shared costs' own category, In a shared cost, takes every shared cost.
 */
export function filedUnder(categories: readonly Category[], category: Category): FiledUnder {
  const under = new Set(categories.filter((candidate) => candidate.id === category.id || candidate.parent === category.id).map((candidate) => candidate.id))
  return {
    row: (row) => categoriesOfRow(row).some((id) => under.has(id)),
    sharedCost: (sharedCost) => category.kind === 'shared-cost' || under.has(sharedCost.category),
  }
}

/** The lines of Entries filed under the category, in the order given. */
export function categoryEntryLines(lines: readonly EntriesLine[], categories: readonly Category[], category: Category): EntriesLine[] {
  const filed = filedUnder(categories, category)
  return lines.filter((line) => (line.kind === 'entry' ? filed.row(line.row) : filed.sharedCost(line.entry.sharedCost)))
}
