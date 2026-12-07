import type { Category } from '../../workbook/domain/category'
import type { Transaction } from '../../workbook/domain/transaction'
import type { TransactionItem } from '../../workbook/domain/transactionItem'
import type { RecordId } from '../../../../shared/storage/domain/recordId'

/**
 * Why an item is not a sound member of a shared cost: it names one but is a waiting receipt's line, is not under In a shared cost,
 * carries a link or names a shared cost the file lacks, or it sits under In a shared cost without naming one.
 */
export type MemberProblem = 'no-row' | 'not-filed-in' | 'linked' | 'unknown' | 'without-shared-cost'

/** What a member is checked against: the file's shared costs and its categories. */
export interface MemberBook {
  readonly sharedCosts: readonly { readonly id: RecordId }[]
  readonly categories: readonly Pick<Category, 'id' | 'kind'>[]
}

/**
 * The one rule of a member, which the reader doubts by and every write keeps: a part of an entry's row under In a shared cost,
 * with no link, so an asset page and a shared cost never both count the same money, naming a shared cost the file holds.
 */
export function memberProblem(item: Pick<TransactionItem, 'transaction' | 'category' | 'link' | 'sharedCost'>, book: MemberBook): MemberProblem | null {
  const filedIn = book.categories.some((category) => category.id === item.category && category.kind === 'shared-cost')
  if (item.sharedCost === null) return filedIn ? 'without-shared-cost' : null
  if (item.transaction === null) return 'no-row'
  if (!filedIn) return 'not-filed-in'
  if (item.link !== null) return 'linked'
  return book.sharedCosts.some((sharedCost) => sharedCost.id === item.sharedCost) ? null : 'unknown'
}

/** The parts of a row that join a shared cost: those `parts` names, or every part when it names none of them. */
export function partsJoining<T extends Pick<TransactionItem, 'id'>>(items: readonly T[], parts: ReadonlySet<RecordId>): readonly T[] {
  return items.some((item) => parts.has(item.id)) ? items.filter((item) => parts.has(item.id)) : items
}

/** Why rows cannot join a shared cost: a move between your accounts stays whole, and a linked part would break the rule of a member. */
export type JoinRefusal = 'move' | 'linked'

/** Why the rows, or with `parts` those parts of them, cannot join a shared cost, or null when they can. */
export function joinRefusal(
  rows: readonly Pick<Transaction, 'id' | 'pair'>[],
  itemsOf: (row: Pick<Transaction, 'id'>) => readonly Pick<TransactionItem, 'id' | 'link'>[],
  parts: ReadonlySet<RecordId> = new Set(),
): JoinRefusal | null {
  if (rows.some((row) => row.pair !== null)) return 'move'
  return rows.some((row) => partsJoining(itemsOf(row), parts).some((item) => item.link !== null)) ? 'linked' : null
}
