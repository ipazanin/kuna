import type { EntriesLine } from '../../sharedCosts/domain/sharedCostEntries'
import type { Category } from '../../workbook/domain/category'
import type { RecordId } from '../../../../shared/storage/domain/recordId'
import { foundBy } from '../../../../shared/text/searchQuery'
import type { SearchQuery } from '../../../../shared/text/searchQuery'

/**
 * The lines a search finds: an entry by its payees, notes and categories, its amount, its euros or a part's amount, and a shared
 * cost by its name, note and category, what it counts or one of its entries' payees and amounts.
 */
export function entriesFound(lines: readonly EntriesLine[], query: SearchQuery | null, categories: ReadonlyMap<RecordId, Category>): readonly EntriesLine[] {
  if (query === null) return lines
  const categoryName = (id: RecordId | null): string => (id === null ? '' : (categories.get(id)?.name ?? ''))
  return lines.filter((line) => {
    if (line.kind === 'entry') {
      const { transaction, items, euros } = line.row
      return foundBy(
        query,
        [transaction.payee, ...items.flatMap((item) => [item.payee, item.note, categoryName(item.category)])],
        [transaction.amount, ...(euros === null ? [] : [euros]), ...items.map((item) => item.amount)],
      )
    }
    const { sharedCost, counted, members } = line.entry
    return foundBy(
      query,
      [sharedCost.payee, sharedCost.note, categoryName(sharedCost.category), ...members.map((member) => member.row.transaction.payee)],
      [...counted.parts.flatMap((part) => (part.euros === null ? [] : [part.euros])), ...members.flatMap((member) => member.parts.map((part) => part.amount))],
    )
  })
}
