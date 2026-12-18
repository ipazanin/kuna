import type { EuroRow } from '../../rates/domain/euroRows'
import type { Category } from '../../workbook/domain/category'
import { hasParts } from '../../workbook/domain/rowItems'
import type { RecordId } from '../../../../shared/storage/domain/recordId'
import { mainCategoryOf } from '../../../../shared/categorising/domain/mainCategory'
import { samePayee } from '../../payees/domain/payeeKey'
import { words } from './words'

/**
 * How an entry reads in a list: who was paid or paid you, or its category when it names nobody, then each other payee a part
 * counts under, and under it its category or Waits on review, with the shared cost it is in, its account or who paid it for you, and its note.
 */
export interface EntryLine {
  readonly title: string
  readonly details: string
  /** The category the entry mostly sits in, null while it waits on review. */
  readonly category: Category | null
}

/**
 * How an entry reads in a table: who was paid or paid you with each other payee a part counts under, blank when it names
 * nobody, its category with the shared cost it is in or Split when it shows its parts, and its note.
 */
export interface EntryCells {
  readonly payee: string
  readonly category: string
  readonly note: string
}

/** What a row leads with: who was paid or paid you, or on a payee's own page, which names the payee, its note or else its category, with who was paid when a part counts under someone else. */
export type EntryLead = 'payee' | 'category'

/** An entry of several parts leaves its category and note to them. One part, a receipt's line too, reads as the entry. */
function entryParts(row: EuroRow, categories: ReadonlyMap<RecordId, Category>, homes: ReadonlyMap<RecordId, string>) {
  const { transaction } = row
  const shown = mainCategoryOf(row.items)
  const category = shown === null ? null : (categories.get(shown) ?? null)
  const home = row.items.length === 1 && row.items[0]!.sharedCost !== null ? homes.get(row.items[0]!.sharedCost) : undefined
  const split = hasParts(row.items)
  const others = row.items
    .map((item) => item.payee.trim())
    .filter((payee, place, all) => payee !== '' && !samePayee(payee, transaction.payee) && all.findIndex((other) => samePayee(other, payee)) === place)
  return {
    category,
    categoryName: [category?.name ?? words.waitsOnReview, ...(home === undefined ? [] : [home])].join(' · '),
    split,
    note: split ? '' : (row.items[0]?.note ?? ''),
    others,
  }
}

/** `accountName` is where its money sat, its account or who paid it for you, blank where the list leaves it out. */
export function entryLine(row: EuroRow, categories: ReadonlyMap<RecordId, Category>, accountName: string, homes: ReadonlyMap<RecordId, string> = new Map(), lead: EntryLead = 'payee'): EntryLine {
  const { transaction } = row
  const { category, categoryName, split, note, others } = entryParts(row, categories, homes)
  if (lead === 'category') {
    const paid = others.length === 0 ? '' : transaction.payee
    return { title: note === '' ? categoryName : note, details: [note === '' ? '' : categoryName, paid, accountName].filter((part) => part !== '').join(' · '), category }
  }
  return {
    title: [transaction.payee === '' ? categoryName : transaction.payee, ...others].join(' · '),
    details: [transaction.payee === '' || split ? '' : categoryName, accountName, note].filter((part) => part !== '').join(' · '),
    category,
  }
}

export function entryCells(row: EuroRow, categories: ReadonlyMap<RecordId, Category>, homes: ReadonlyMap<RecordId, string> = new Map()): EntryCells {
  const { categoryName, split, note, others } = entryParts(row, categories, homes)
  return {
    payee: [row.transaction.payee, ...others].filter((payee) => payee !== '').join(' · '),
    category: split ? words.splitEntry : categoryName,
    note,
  }
}
