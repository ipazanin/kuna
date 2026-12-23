import { computed } from 'vue'

import { words } from './words'
import { amountChangeOn, choosableAccounts, legsOf, rowOnFromOf, rowOnToOf } from '../application/entrySides'
import { deleteComesBack } from '../application/entryWrites'
import { fixedByBank } from '../domain/bankRows'
import { useSpendingBooks } from '../../workbook/application/spendingStore'
import { transferCategoryOf } from '../../workbook/domain/category'
import { isSplit } from '../../workbook/domain/rowItems'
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

  const legs = computed(() => {
    const records = store.state.records
    const shown = entry()
    return shown === null || records === null ? null : legsOf(records, shown)
  })

  const rowOnFrom = computed(() => rowOnFromOf(entry(), legs.value, transfer()))
  const rowOnTo = computed(() => rowOnToOf(entry(), legs.value, transfer()))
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
  const amountChange = computed(() => amountChangeOn(rowOnFrom.value, accounts.value, lines()))

  const bankNote = computed(() => (rowOnFrom.value?.pending === true || rowOnTo.value?.pending === true ? words.edit.pending : fromBooked.value || toBooked.value ? words.edit.bookedByBank : null))
  /** Where the entry came from, said once under its kind: what the bank fixed on it or that it has not booked it yet, and that a statement brings it back once deleted. */
  const sourceNote = computed(() => {
    const shown = entry()
    const rows = legs.value ?? (shown === null ? [] : [shown])
    return [bankNote.value, deleteComesBack(rows) ? words.edit.comesBack : null].filter((sentence): sentence is string => sentence !== null).join(' ')
  })

  const choosable = computed(() => choosableAccounts(accounts.value, day() ?? today(), entry(), legs.value))
  /** The accounts to pick, and last Someone else paid where the entry may be money someone else paid for you, in euros. */
  const accountItems = computed(() => [
    ...choosable.value.map((candidate) => ({ label: candidate.name, value: candidate.id as string, description: candidate.currency })),
    ...(someoneElsePaid() ? [{ label: spendingWords.someoneElsePaid, value: SOMEONE_ELSE_PAID as string, description: EURO }] : []),
  ])
  /** What the money-out side offers: a split entry keeps its parts on its own account, so it offers only that one and Someone else paid where it may become that. */
  const fromItems = computed(() => (isSplit(lines()) ? accountItems.value.filter((item) => item.value === entry()?.account || item.value === SOMEONE_ELSE_PAID) : accountItems.value))

  /** A row the bank booked keeps the way its money went, since out and in set the amount's sign. A transfer needs two accounts and Between my accounts. */
  const kindOptions = computed(() => {
    const shown = entry()
    const out = { value: 'out' as const, label: words.edit.kinds.out }
    const into = { value: 'in' as const, label: words.edit.kinds.in }
    const movable = transferCategoryOf(store.state.workbook?.categories ?? []) !== null && (choosable.value.length > 1 || legs.value !== null)
    return [...(shown !== null && bookedByBank(shown) ? [shown.amount < 0 ? out : into] : [out, into]), ...(movable ? [{ value: 'transfer' as const, label: words.edit.kinds.transfer }] : [])]
  })

  return { accountOf, legs, rowOnFrom, rowOnTo, fromAccountFixed, toAccountFixed, fromBooked, toBooked, amountChange, sourceNote, choosable, accountItems, fromItems, kindOptions }
}
