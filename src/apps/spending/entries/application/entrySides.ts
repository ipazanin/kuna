import { otherLegOf } from './entryWrites'
import { amountChangeOf } from '../domain/amountChange'
import type { AmountChange } from '../domain/amountChange'
import type { SpendingRecords } from '../../workbook/domain/readSpendingBook'
import { takesNewRowsByHand } from '../../workbook/domain/account'
import type { Account } from '../../workbook/domain/account'
import type { Transaction } from '../../workbook/domain/transaction'
import type { TransactionItem } from '../../workbook/domain/transactionItem'
import type { CivilDate } from '../../../../shared/calendar/civilDate'

/** An entry and its other leg as the file holds them, the money-out leg first. */
export type EntryLegs = readonly [Transaction, Transaction]

/** The entry and its other leg, the money-out leg first, or null for an entry that is no transfer's leg. */
export function legsOf(records: Pick<SpendingRecords, 'transactions'>, entry: Transaction): EntryLegs | null {
  const other = otherLegOf(records, entry)
  if (other === null) return null
  return entry.amount < 0 ? [entry, other] : [other, entry]
}

/** The row on the money-out side: a transfer's first leg, or the entry itself unless it is money in typed as a transfer. */
export function rowOnFromOf(entry: Transaction | null, legs: EntryLegs | null, transfer: boolean): Transaction | null {
  return legs?.[0] ?? (!transfer || (entry?.amount ?? 0) < 0 ? entry : null)
}

/** The row on the money-in side: a transfer's second leg, or money in once it is typed as a transfer. */
export function rowOnToOf(entry: Transaction | null, legs: EntryLegs | null, transfer: boolean): Transaction | null {
  return legs?.[1] ?? (transfer && (entry?.amount ?? 0) > 0 ? entry : null)
}

/**
 * How the amount of the row on the money-out side may change, on its account or as money someone else paid for you, or over
 * the whole for a new entry or one on an account that is gone.
 */
export function amountChangeOn(rowOnFrom: Transaction | null, accounts: readonly Account[], items: readonly TransactionItem[]): AmountChange {
  if (rowOnFrom === null) return 'whole'
  if (rowOnFrom.account === null) return amountChangeOf(rowOnFrom, null, items)
  const on = accounts.find((candidate) => candidate.id === rowOnFrom.account)
  return on === undefined ? 'whole' : amountChangeOf(rowOnFrom, on, items)
}

/** The open accounts that take typed rows on the day, and the ones the entry and its other leg are already on, closed or filled by the bank or its file. */
export function choosableAccounts(accounts: readonly Account[], day: CivilDate, entry: Transaction | null, legs: EntryLegs | null): Account[] {
  const own = new Set([entry?.account, ...(legs ?? []).map((leg) => leg.account)])
  return accounts.filter((candidate) => takesNewRowsByHand(candidate, day) || own.has(candidate.id))
}
