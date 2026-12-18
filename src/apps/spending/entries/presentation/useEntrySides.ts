import { computed } from 'vue'

import { words } from './words'
import { deleteComesBack, otherLegOf } from '../application/entryWrites'
import { amountChangeOf } from '../domain/amountChange'
import { fixedByBank } from '../domain/bankRows'
import { useSpendingBooks } from '../../workbook/application/spendingStore'
import { takesNewRowsByHand } from '../../workbook/domain/account'
import { transferCategoryOf } from '../../workbook/domain/category'
import { SOMEONE_ELSE_PAID } from '../../workbook/domain/transaction'
import type { Transaction } from '../../workbook/domain/transaction'
import type { TransactionItem } from '../../workbook/domain/transactionItem'
import { words as spendingWords } from '../../words'
import { EURO } from '../../../../shared/money/currencyCode'
import { today } from '../../../../shared/calendar/civilDate'
import type { CivilDate } from '../../../../shared/calendar/civilDate'

/** The entry an edit page types, as the page holds it. */
export interface EntryOnPage {
  /** The entry on file, or null while one is added. */
  readonly entry: () => Transaction | null
  /** Whether the fields type a move between two of your accounts. */
  readonly transfer: () => boolean
  /** The entry's items as the file holds them. */
  readonly lines: () => readonly TransactionItem[]
  /** The day typed, or null while it does not read. */
  readonly day: () => CivilDate | null
  /** Whether the Account select offers Someone else paid beside the accounts. */
  readonly someoneElsePaid: () => boolean
}

/**
 * The rows on each side of an entry being edited and what the bank fixed on them: a transfer's two legs, money in on the To side
 * once it turns into a transfer, the account a statement fixed, the amount and day the bank booked, and how the amount may change.
 * With them the accounts and kinds the entry can take.
 */
export function useEntrySides({ entry, transfer, lines, day, someoneElsePaid }: EntryOnPage) {
  const store = useSpendingBooks()
  const accounts = computed(() => store.state.workbook?.accounts ?? [])
  const accountOf = (id: string | null) => accounts.value.find((candidate) => candidate.id === id) ?? null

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

  const bankNote = computed(() => (rowOnFrom.value?.pending === true || rowOnTo.value?.pending === true ? words.edit.pending : fromBooked.value || toBooked.value ? words.edit.bookedByBank : null))
  /** Where the entry came from, said once under its kind: what the bank fixed on it or that it has not booked it yet, and that a statement brings it back once deleted. */
  const sourceNote = computed(() => {
    const shown = entry()
    const rows = legs.value ?? (shown === null ? [] : [shown])
    return [bankNote.value, deleteComesBack(rows) ? words.edit.comesBack : null].filter((sentence): sentence is string => sentence !== null).join(' ')
  })

  /** The open accounts that take typed rows on the entry's day, and the ones the entry is already on, closed or filled by the bank or its file. */
  const choosable = computed(() => {
    const own = new Set([entry()?.account, ...(legs.value ?? []).map((leg) => leg.account)])
    return accounts.value.filter((candidate) => takesNewRowsByHand(candidate, day() ?? today()) || own.has(candidate.id))
  })
  /** The accounts to pick, and last Someone else paid where the entry may be money someone else paid for you, in euros. */
  const accountItems = computed(() => [
    ...choosable.value.map((candidate) => ({ label: candidate.name, value: candidate.id as string, description: candidate.currency })),
    ...(someoneElsePaid() ? [{ label: spendingWords.someoneElsePaid, value: SOMEONE_ELSE_PAID as string, description: EURO }] : []),
  ])

  /** A row the bank booked keeps the way its money went, since out and in set the amount's sign. A transfer needs two accounts and Between my accounts. */
  const kindOptions = computed(() => {
    const shown = entry()
    const out = { value: 'out' as const, label: words.edit.kinds.out }
    const into = { value: 'in' as const, label: words.edit.kinds.in }
    const movable = transferCategoryOf(store.state.workbook?.categories ?? []) !== null && (choosable.value.length > 1 || legs.value !== null)
    return [...(shown !== null && bookedByBank(shown) ? [shown.amount < 0 ? out : into] : [out, into]), ...(movable ? [{ value: 'transfer' as const, label: words.edit.kinds.transfer }] : [])]
  })

  return { accountOf, legs, rowOnFrom, rowOnTo, fromAccountFixed, toAccountFixed, fromBooked, toBooked, amountChange, sourceNote, choosable, accountItems, kindOptions }
}
