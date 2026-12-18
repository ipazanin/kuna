import { computed } from 'vue'

import type { EntryKind } from './useEntryFields'
import type { EntrySplitTyping } from './useEntrySplit'
import type { PartFiling } from './usePartFiling'
import { positiveAmount } from './useTransferTyping'
import { words } from './words'
import { words as sharedCostWords } from '../../sharedCosts/presentation/words'
import { beforeStartDay } from '../../workbook/domain/account'
import type { Account } from '../../workbook/domain/account'
import type { TransactionItem } from '../../workbook/domain/transactionItem'
import { words as spendingWords } from '../../words'
import { civilDate } from '../../../../shared/calendar/civilDate'
import type { CivilDate } from '../../../../shared/calendar/civilDate'

/** What the entry's edit page types, as the page holds it. */
export interface TypedEntry {
  readonly kind: () => EntryKind
  readonly amount: () => string
  /** Why the arrived amount of a transfer does not read, or null. */
  readonly arrivedError: () => string | null
  readonly category: () => string
  /** The categories and shared costs the category picker offers. */
  readonly pickable: () => ReadonlySet<string>
  readonly partFiling: PartFiling
  /** The one item of an entry not split, whose category the fields edit. */
  readonly wholeItem: () => TransactionItem | null
  /** Whether the fields file the entry as one item. */
  readonly whole: () => boolean
  readonly from: () => Account | null
  readonly to: () => Account | null
  /** Whether someone else paid, which takes Paid by in place of an account. */
  readonly paying: () => boolean
  /** Why Paid by does not read, or null. */
  readonly paidBy: () => string | null
  readonly day: () => CivilDate | null
  readonly splitting: () => boolean
  readonly splitTyping: EntrySplitTyping
  /** Why Save cannot file a changed receipt line under its category, by the line's id. */
  readonly lineRefusals: () => ReadonlyMap<string, string>
}

function openedAfter(on: CivilDate, onAccount: Account | null): string | null {
  return onAccount !== null && beforeStartDay(onAccount, on) ? words.edit.beforeOpened(onAccount.openedOn) : null
}

/** What stops the entry's fields from being saved, by field, each null while the field reads, and whether none does. */
export function useEntryErrors(typed: TypedEntry) {
  const errors = computed(() => {
    const transfer = typed.kind() === 'transfer'
    const day = typed.day()
    const outcome = typed.splitTyping.outcome.value
    return {
      amount: positiveAmount(typed.amount()) === null ? words.edit.anAmount : null,
      toAmount: typed.arrivedError(),
      category:
        !transfer && typed.whole() && typed.category() !== '' && !typed.pickable().has(typed.category())
          ? words.split.refusals['unknown-category']
          : typed.whole() && typed.partFiling.joins(typed.category()) && typed.paying()
            ? words.paidForYou.noSharedCost
            : typed.whole() && typed.partFiling.joins(typed.category()) && typed.wholeItem()?.link != null
              ? sharedCostWords.unlinkFirst
              : null,
      account: !typed.paying() && typed.from() === null ? words.edit.pickAccount : null,
      paidBy: typed.paying() ? typed.paidBy() : null,
      toAccount: transfer && (typed.to() === null || typed.to()?.id === typed.from()?.id) ? words.edit.otherAccount : null,
      lines: typed.splitting() ? null : ([...typed.lineRefusals().values()][0] ?? null),
      split: typed.splitting() && (outcome === null || 'refused' in outcome) ? (typed.splitTyping.refusal.value ?? words.split.refusals['unknown-category']) : null,
      date: day === null ? spendingWords.form.aDate(civilDate(2026, 3, 15)) : (openedAfter(day, typed.from()) ?? (transfer ? openedAfter(day, typed.to()) : null)),
    }
  })
  const valid = computed(() => Object.values(errors.value).every((error) => error === null))
  return { errors, valid }
}
