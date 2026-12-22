import { computed, watch } from 'vue'

import { newEntry, retypedEntry } from '../application/entryWrites'
import type { EntryFields } from './useEntryFields'
import { useEntrySplit } from './useEntrySplit'
import type { EntryDraft } from '../application/entryWrites'
import type { PartFiling } from './usePartFiling'
import { positiveAmount } from './useTransferTyping'
import { refiledReceiptLines } from '../../receipts/domain/receiptLines'
import type { lineRefilesOf } from '../../receipts/domain/receiptLines'
import { SOMEONE_ELSE_PAID } from '../../workbook/domain/transaction'
import type { AccountChoice, Transaction } from '../../workbook/domain/transaction'
import type { TransactionItem } from '../../workbook/domain/transactionItem'
import { negateAccountMoney } from '../../../../shared/money/accountMoney'
import { amountForTyping } from '../../../../shared/money/typedAmount'
import type { RecordId } from '../../../../shared/storage/domain/recordId'

/** The entry an edit page types and what the page knows about it. */
export interface EntryTyped {
  readonly fields: EntryFields
  /** The entry on file, or null while one is added. */
  readonly entry: () => Transaction | null
  /** The entry's items as the file holds them. */
  readonly lines: () => readonly TransactionItem[]
  /** Whether the entry on file is split. */
  readonly split: () => boolean
  /** The one item of an entry not split, whose category and note the fields edit. */
  readonly wholeItem: () => TransactionItem | null
  /** Where the entry's money sat: an account that is there, Someone else paid, or null while neither is picked. */
  readonly account: () => AccountChoice | null
  /** Whether the entry's amount follows what its parts add up to. */
  readonly follows: () => boolean
  readonly partFiling: PartFiling
  /** The receipt lines as Save refiles them. */
  readonly lineRefiles: () => ReturnType<typeof lineRefilesOf>
  /** The id a new entry keeps while it is typed. */
  readonly draftId: string
}

/**
 * The entry as the fields type it: its amount signed as money out or in, its row, the parts typed while it is split, and the
 * whole entry with the work that adds what it needs first in the same write, or null while a field does not read.
 */
export function useTypedEntry({ fields, entry, lines, split, wholeItem, account: accountChoice, follows, partFiling, lineRefiles, draftId }: EntryTyped) {
  /** The row's account as the file holds it, null when someone else paid, or undefined while none is picked. */
  const rowAccount = (): RecordId | null | undefined => {
    const choice = accountChoice()
    return choice === null ? undefined : choice === SOMEONE_ELSE_PAID ? null : choice
  }
  const { kind, amount, category, payee, note, labels, event, countsUnder, partPayees, day, kit } = fields
  const { partLabels, partEvents } = kit

  /** The amount typed, signed as money out or in, or null while it does not read. */
  const signedAmount = computed(() => {
    const typed = positiveAmount(amount.value)
    return typed === null || kind.value !== 'out' ? typed : negateAccountMoney(typed)
  })
  /** The entry's row as the fields type it, over the one on file or as a new one, which a split places its parts in. */
  const typedRow = computed((): Transaction | null => {
    const signed = signedAmount.value
    const on = day.value
    const account = rowAccount()
    if (signed === null || account === undefined || on === null || kind.value === 'transfer') return null
    const typedEntry = newEntry({ account, date: on, amount: signed, payee: payee.value, category: null, note: '', labels: [] }, () => draftId)
    const shown = entry()
    return shown === null ? typedEntry.row : retypedEntry({ row: shown, items: lines() }, typedEntry).row
  })
  /** The parts typed while the fields split the entry, which start at the entry's own or at its one item and a rest. */
  const splitTyping = useEntrySplit({ held: lines, follows, row: () => typedRow.value, amount: () => positiveAmount(amount.value) }, kit, fields.split)
  const { splitting } = splitTyping
  watch(
    () => (splitting.value && splitTyping.whole.value === null ? splitTyping.sum.value : null),
    (sum) => {
      if (sum !== null) amount.value = amountForTyping(sum)
    },
  )

  function beginSplit(): void {
    splitTyping.begin({ item: wholeItem()?.id ?? null, category: category.value, note: note.value, payee: countsUnder.value, labels: labels.value, event: event.value })
  }

  /** The plain entry as the fields type it, over the one on file or as a new one, or null while a field does not read. A split one keeps its parts as typed. */
  const typedDraft = computed((): EntryDraft | null => {
    const signed = signedAmount.value
    const account = rowAccount()
    const on = day.value
    if (kind.value === 'transfer' || signed === null || account === undefined || on === null) return null
    if (splitting.value) return splitTyping.draft.value
    const filing = partFiling.filing.value
    const filed = category.value === '' ? { category: null, sharedCost: null } : partFiling.fieldsOf(category.value)
    if (filed === null && !split()) return null
    const typedEntry = newEntry(
      {
        account,
        date: on,
        amount: signed,
        payee: payee.value,
        category: filed?.category ?? null,
        sharedCost: filed?.sharedCost ?? null,
        note: note.value,
        labels: split() ? [] : labels.value,
        event: event.value,
        countsUnder: countsUnder.value,
      },
      () => draftId,
    )
    const refiled = refiledReceiptLines(filing.categories, lines(), lineRefiles().refiles)
    if ('refused' in refiled) return null
    const parts = split()
      ? refiled.map((part) => ({ ...part, labels: partLabels.value[part.id] ?? part.labels, event: partEvents.value[part.id] ?? part.event, payee: partPayees.value[part.id] ?? part.payee }))
      : typedEntry.items
    const carried = new Set(parts.flatMap((part) => part.labels))
    return {
      entry: { row: typedEntry.row, items: parts },
      split: null,
      prepare: (unit) => {
        kit.addCarried(unit, carried)
        filing.addFor(unit, parts)
      },
    }
  })

  return { signedAmount, typedRow, splitTyping, beginSplit, typedDraft }
}
