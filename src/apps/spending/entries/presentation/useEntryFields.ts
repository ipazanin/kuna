import { computed, ref } from 'vue'

import { useLabelsAndEvents } from './useLabelsAndEvents'
import type { LineFiling } from '../../receipts/domain/receiptLines'
import { lineFilingOf } from '../../receipts/domain/receiptLines'
import { BY_DAYS } from '../../workbook/domain/event'
import type { EventChoice } from '../../workbook/domain/event'
import { accountChoiceOf } from '../../workbook/domain/transaction'
import type { Transaction } from '../../workbook/domain/transaction'
import type { TransactionItem } from '../../workbook/domain/transactionItem'
import { parseCivilDate, today } from '../../../../shared/calendar/civilDate'
import { absAccountMoney } from '../../../../shared/money/accountMoney'
import { amountForTyping } from '../../../../shared/money/typedAmount'
import type { RecordId } from '../../../../shared/storage/domain/recordId'

export type EntryKind = 'out' | 'in' | 'transfer'

/** What the fields start at: the entry on file, or none for a new one, and the accounts a new entry starts on. */
export interface FieldsStart {
  readonly entry: Transaction | null
  /** The entry and its other leg, the money-out leg first, or null for an entry that is no transfer's leg. */
  readonly legs: readonly [Transaction, Transaction] | null
  /** The entry's items as the file holds them. */
  readonly lines: readonly TransactionItem[]
  /** The one item of an entry not split, whose category and note the fields edit. */
  readonly whole: TransactionItem | null
  /** The account a new entry starts on. */
  readonly firstAccount: string
  /** The account the To side of a new transfer starts on, other than the one given. */
  readonly otherAccount: (account: string) => string
}

/**
 * The fields of an entry's edit page as typed: its kind, amounts, accounts, day, payee, category, note, labels, event and who
 * it counts under, and each part's payee and receipt line filing by the part's id.
 */
export function useEntryFields() {
  const kind = ref<EntryKind>('out')
  const amount = ref('')
  const toAmount = ref('')
  const lessArrived = ref(false)
  const category = ref('')
  /** The account's id, or `SOMEONE_ELSE_PAID` for money someone else paid for you. */
  const account = ref('')
  const toAccount = ref('')
  const date = ref('')
  const payee = ref('')
  const note = ref('')
  /** The labels and event choice of an entry not split. A split one's parts keep theirs by the part's id. */
  const labels = ref<readonly RecordId[]>([])
  const event = ref<EventChoice>(BY_DAYS)
  /** Who an entry not split counts under, and each part of a split one by the part's id, blank for the entry's payee. */
  const countsUnder = ref('')
  const partPayees = ref<Record<string, string>>({})
  /** The category and note of each receipt line by its id, which its heading follows and Save files the line under. */
  const lineFilings = ref<Record<string, LineFiling>>({})
  const day = computed(() => parseCivilDate(date.value))
  const kit = useLabelsAndEvents(() => day.value)

  /** The fields apart from Category as one text, to tell whether the person changed any since they were filled. The link field compares Category itself. */
  const typedNow = computed(() =>
    JSON.stringify([
      kind.value,
      amount.value,
      toAmount.value,
      lessArrived.value,
      account.value,
      toAccount.value,
      date.value,
      payee.value,
      note.value,
      countsUnder.value,
      partPayees.value,
      labels.value,
      kit.partLabels.value,
      event.value,
      kit.partEvents.value,
      lineFilings.value,
    ]),
  )

  /** Fills the fields from the entry on file, or for a new entry of money out today on the account it starts on. */
  function fill({ entry, legs, lines, whole, firstAccount, otherAccount }: FieldsStart): void {
    kind.value = legs !== null ? 'transfer' : entry === null || entry.amount < 0 ? 'out' : 'in'
    const onFile = legs?.[0] ?? entry
    account.value = onFile === null ? firstAccount : accountChoiceOf(onFile)
    toAccount.value = legs?.[1].account ?? otherAccount(account.value)
    amount.value = entry === null ? '' : amountForTyping(absAccountMoney((legs?.[0] ?? entry).amount))
    toAmount.value = legs === null ? '' : amountForTyping(absAccountMoney(legs[1].amount))
    lessArrived.value = false
    category.value = whole?.sharedCost ?? whole?.category ?? ''
    date.value = entry?.date ?? today()
    payee.value = entry?.payee ?? ''
    note.value = whole?.note ?? ''
    countsUnder.value = whole?.payee ?? ''
    partPayees.value = Object.fromEntries(lines.map((line) => [line.id, line.payee]))
    labels.value = whole?.labels ?? []
    event.value = whole?.event ?? BY_DAYS
    kit.start(lines.map((line) => ({ part: line.id, labels: line.labels, event: line.event })))
    lineFilings.value = Object.fromEntries(lines.flatMap((line) => (line.receipt === null ? [] : [[line.id, lineFilingOf(line)]])))
  }

  return { kind, amount, toAmount, lessArrived, category, account, toAccount, date, payee, note, labels, event, countsUnder, partPayees, lineFilings, day, kit, typedNow, fill }
}

export type EntryFields = ReturnType<typeof useEntryFields>
