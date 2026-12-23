import { computed } from 'vue'
import type { Ref, WritableComputedRef } from 'vue'

import { amountChangeOn, choosableAccounts, legsOf, rowOnFromOf } from '../application/entrySides'
import type { EntryLegs } from '../application/entrySides'
import { startingAccount } from '../infrastructure/lastAccount'
import { splitOfItems } from './useEntrySplit'
import type { SplitState } from './useEntrySplit'
import { useLabelsAndEvents } from './useLabelsAndEvents'
import type { PartKey } from './useLabelsAndEvents'
import type { LineFiling } from '../../receipts/domain/receiptLines'
import { lineFilingOf } from '../../receipts/domain/receiptLines'
import type { Account } from '../../workbook/domain/account'
import { BY_DAYS } from '../../workbook/domain/event'
import type { EventChoice } from '../../workbook/domain/event'
import type { SpendingBook, SpendingRecords } from '../../workbook/domain/readSpendingBook'
import { isSplit, rowItemsOf } from '../../workbook/domain/rowItems'
import { accountChoiceOf } from '../../workbook/domain/transaction'
import type { Transaction } from '../../workbook/domain/transaction'
import type { TransactionItem } from '../../workbook/domain/transactionItem'
import { parseCivilDate, today } from '../../../../shared/calendar/civilDate'
import { absAccountMoney } from '../../../../shared/money/accountMoney'
import { amountForTyping } from '../../../../shared/money/typedAmount'
import type { RecordId } from '../../../../shared/storage/domain/recordId'
import type { SplitField } from '../../../../shared/ui/splitFields'

export type EntryKind = 'out' | 'in' | 'transfer'

/** The parts an entry's edit page types while it splits the entry, with who each counts under by the field's id. */
export interface EntrySplitForm {
  parts: SplitField<RecordId>[]
  payees: Record<number, string>
}

/**
 * The fields of an entry's edit page as typed: its kind, amounts, accounts, day, payee, category, note, labels, event and who it
 * counts under, each part's payee, receipt line filing, labels and event by the part's id, and the parts typed while it is split.
 */
export interface EntryForm {
  kind: EntryKind
  amount: string
  toAmount: string
  lessArrived: boolean
  /** The picked category or shared cost, blank for none. */
  category: string
  /** The account's id, or `SOMEONE_ELSE_PAID` for money someone else paid for you. */
  account: string
  /** The informal loan picked in Paid by, by its bare UUID, blank while Paid by shows the saved movement's loan. */
  paidBy: string
  toAccount: string
  date: string
  payee: string
  note: string
  /** The labels and event choice of an entry not split. A split one's parts keep theirs by the part's id. */
  labels: readonly RecordId[]
  event: EventChoice
  /** Who an entry not split counts under, blank for the entry's payee. */
  countsUnder: string
  partPayees: Record<string, string>
  /** The category and note of each receipt line by its id, which its heading follows and Save files the line under. */
  lineFilings: Record<string, LineFiling>
  partLabels: Readonly<Record<PartKey, readonly RecordId[]>>
  partEvents: Record<PartKey, EventChoice>
  /** The parts typed while the page splits the entry, or null while it does not. */
  split: EntrySplitForm | null
}

/** What the fields start at: the entry on file, or none for a new one, and the accounts a new entry starts on. */
interface EntryFormStart {
  readonly entry: Transaction | null
  /** The entry and its other leg, the money-out leg first, or null for an entry that is no transfer's leg. */
  readonly legs: EntryLegs | null
  /** The entry's items as the file holds them. */
  readonly lines: readonly TransactionItem[]
  /** The one item of an entry not split, whose category and note the fields edit. */
  readonly whole: TransactionItem | null
  /** The account a new entry starts on. */
  readonly firstAccount: string
  /** The accounts the entry may be on, the first other than its own being where the To side of a new transfer starts. */
  readonly choosable: readonly Account[]
  /** The parts of an entry split by hand, which open in the parts editor, or null to open it whole. */
  readonly split: ReturnType<typeof splitOfItems> | null
}

/** The fields from the entry on file, or for a new entry of money out today on the account it starts on. */
function entryFormOf({ entry, legs, lines, whole, firstAccount, choosable, split }: EntryFormStart): EntryForm {
  const onFile = legs?.[0] ?? entry
  const account = onFile === null ? firstAccount : accountChoiceOf(onFile)
  const opened = [...lines.map((line) => ({ part: line.id as PartKey, labels: line.labels, event: line.event })), ...(split?.opened ?? [])]
  return {
    kind: legs !== null ? 'transfer' : entry === null || entry.amount < 0 ? 'out' : 'in',
    amount: entry === null ? '' : amountForTyping(absAccountMoney((legs?.[0] ?? entry).amount)),
    toAmount: legs === null ? '' : amountForTyping(absAccountMoney(legs[1].amount)),
    lessArrived: false,
    category: whole?.sharedCost ?? whole?.category ?? '',
    account,
    paidBy: '',
    toAccount: legs?.[1].account ?? choosable.find((candidate) => candidate.id !== account)?.id ?? '',
    date: entry?.date ?? today(),
    payee: entry?.payee ?? '',
    note: whole?.note ?? '',
    labels: whole?.labels ?? [],
    event: whole?.event ?? BY_DAYS,
    countsUnder: whole?.payee ?? '',
    partPayees: Object.fromEntries(lines.map((line) => [line.id, line.payee])),
    lineFilings: Object.fromEntries(lines.flatMap((line) => (line.receipt === null ? [] : [[line.id, lineFilingOf(line)]]))),
    partLabels: Object.fromEntries(opened.map(({ part, labels }) => [part, labels])),
    partEvents: Object.fromEntries(opened.map(({ part, event }) => [part, event])),
    split: split === null ? null : { parts: split.parts, payees: split.payees },
  }
}

/** The fields an entry's edit page fills from the books: the entry's, or a new entry's, with the parts of one split by hand open in the parts editor. */
export function entryFormFromBooks(book: Pick<SpendingBook, 'accounts' | 'items' | 'receipts'>, records: Pick<SpendingRecords, 'transactions'>, shown: Transaction | null): EntryForm {
  const lines = shown === null ? [] : rowItemsOf({ items: book.items })(shown)
  const legs = shown === null ? null : legsOf(records, shown)
  const splitNow = isSplit(lines)
  // Parts typed by hand open in the parts editor as on Add, unlike a receipt's lines or the parts a loan link fixed.
  const byHand = splitNow && !book.receipts.some((held) => held.transaction === shown?.id) && !lines.some((line) => line.splitByLink)
  const follows = amountChangeOn(rowOnFromOf(shown, legs, legs !== null), book.accounts, lines) === 'parts'
  const on = shown?.date ?? today()
  return entryFormOf({
    entry: shown,
    legs,
    lines,
    whole: splitNow ? null : (lines[0] ?? null),
    firstAccount: startingAccount(book.accounts, on)?.id ?? '',
    choosable: choosableAccounts(book.accounts, on, shown, legs),
    split: byHand ? splitOfItems(lines, follows) : null,
  })
}

/** What of the form tells a change: all of it, with each split part told apart by its place, since a fill numbers the fields afresh. */
export function comparedEntryForm(form: EntryForm) {
  const places = new Map((form.split?.parts ?? []).map((part, place) => [String(part.id), `part ${place}`]))
  const byPlace = <Value>(byPart: Readonly<Record<PartKey, Value>>): Record<string, Value> => Object.fromEntries(Object.entries(byPart).map(([part, held]) => [places.get(part) ?? part, held]))
  return {
    ...form,
    partLabels: byPlace(form.partLabels),
    partEvents: byPlace(form.partEvents),
    split: form.split === null ? null : { parts: form.split.parts.map(({ id: _id, ...part }) => part), payees: byPlace(form.split.payees) },
  }
}

/**
 * The fields of an entry's edit page as refs into the form the page holds, for its fields and composables to read and write,
 * with the labels and events of its parts and the parts typed while it is split.
 */
export function useEntryFields(form: Ref<EntryForm | null>) {
  const field = <Name extends keyof EntryForm>(name: Name, blank: EntryForm[Name]): WritableComputedRef<EntryForm[Name]> =>
    computed({
      get: () => form.value?.[name] ?? blank,
      set: (typed) => {
        if (form.value !== null) form.value[name] = typed
      },
    })
  const kind = field('kind', 'out')
  const amount = field('amount', '')
  const toAmount = field('toAmount', '')
  const lessArrived = field('lessArrived', false)
  const category = field('category', '')
  const account = field('account', '')
  const paidBy = field('paidBy', '')
  const toAccount = field('toAccount', '')
  const date = field('date', '')
  const payee = field('payee', '')
  const note = field('note', '')
  const labels = field('labels', [])
  const event = field('event', BY_DAYS)
  const countsUnder = field('countsUnder', '')
  const partPayees = field('partPayees', {})
  const lineFilings = field('lineFilings', {})
  const day = computed(() => parseCivilDate(date.value))
  const kit = useLabelsAndEvents(() => day.value, { partLabels: field('partLabels', {}), partEvents: field('partEvents', {}) })
  const splitForm = (): EntrySplitForm => form.value?.split ?? { parts: [], payees: {} }
  const split: SplitState = {
    splitting: computed({
      get: () => (form.value?.split ?? null) !== null,
      set: (splitting) => {
        if (form.value !== null) form.value.split = splitting ? splitForm() : null
      },
    }),
    parts: computed({
      get: () => form.value?.split?.parts ?? [],
      set: (parts) => {
        if (form.value !== null) form.value.split = { ...splitForm(), parts }
      },
    }),
    payees: computed({
      get: () => form.value?.split?.payees ?? {},
      set: (payees) => {
        if (form.value !== null) form.value.split = { ...splitForm(), payees }
      },
    }),
  }

  return { kind, amount, toAmount, lessArrived, category, account, paidBy, toAccount, date, payee, note, labels, event, countsUnder, partPayees, lineFilings, day, kit, split }
}

export type EntryFields = ReturnType<typeof useEntryFields>
