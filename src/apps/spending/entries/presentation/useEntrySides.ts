import { computed } from 'vue'

import { words } from './words'
import { deleteComesBack, otherLegOf } from '../application/entryWrites'
import { amountChangeOf } from '../domain/amountChange'
import { fixedByBank } from '../domain/bankRows'
import { useSpendingBooks } from '../../workbook/application/spendingStore'
import type { Transaction } from '../../workbook/domain/transaction'
import type { TransactionItem } from '../../workbook/domain/transactionItem'

/**
 * The rows on each side of an entry being edited and what the bank fixed on them: a transfer's two legs, money in on the To side
 * once it turns into a transfer, the account a statement fixed, the amount and day the bank booked, and how the amount may change.
 */
export function useEntrySides(entry: () => Transaction | null, transfer: () => boolean, lines: () => readonly TransactionItem[]) {
  const store = useSpendingBooks()
  const accountOf = (id: string) => store.state.workbook?.accounts.find((candidate) => candidate.id === id) ?? null

  /** The entry and its other leg as the file holds them, the money-out leg first. */
  const legs = computed((): readonly [Transaction, Transaction] | null => {
    const records = store.state.records
    const shown = entry()
    if (shown === null || records === null) return null
    const other = otherLegOf(records, shown)
    if (other === null) return null
    return shown.amount < 0 ? [shown, other] : [other, shown]
  })

  const rowOnFrom = computed(() => legs.value?.[0] ?? (!transfer() || (entry()?.amount ?? 0) < 0 ? entry() : null))
  const rowOnTo = computed(() => legs.value?.[1] ?? (transfer() && (entry()?.amount ?? 0) > 0 ? entry() : null))
  /** Whether a statement brought the row on a side, which fixes its account. */
  const fromAccountFixed = computed(() => (rowOnFrom.value?.importKey ?? '') !== '')
  const toAccountFixed = computed(() => (rowOnTo.value?.importKey ?? '') !== '')

  /** Whether the bank fixed the amount and day of the row, as on an account it fills, whose balance it checks. */
  function bookedByBank(row: Transaction | null): boolean {
    const on = row === null ? null : accountOf(row.account)
    return row !== null && on !== null && fixedByBank(row, on)
  }
  const fromBooked = computed(() => bookedByBank(rowOnFrom.value))
  const toBooked = computed(() => bookedByBank(rowOnTo.value))
  const amountChange = computed(() => {
    const on = rowOnFrom.value === null ? null : accountOf(rowOnFrom.value.account)
    return rowOnFrom.value === null || on === null ? 'whole' : amountChangeOf(rowOnFrom.value, on, lines())
  })

  const bankNote = computed(() => (rowOnFrom.value?.pending === true || rowOnTo.value?.pending === true ? words.dialog.pending : fromBooked.value || toBooked.value ? words.dialog.bookedByBank : null))
  /** Where the entry came from, said once under its kind: what the bank fixed on it or that it has not booked it yet, and that a statement brings it back once deleted. */
  const sourceNote = computed(() => {
    const shown = entry()
    const rows = legs.value ?? (shown === null ? [] : [shown])
    return [bankNote.value, deleteComesBack(rows) ? words.dialog.comesBack : null].filter((sentence): sentence is string => sentence !== null).join(' ')
  })

  return { accountOf, legs, rowOnFrom, rowOnTo, fromAccountFixed, toAccountFixed, fromBooked, toBooked, amountChange, sourceNote, bookedByBank }
}
