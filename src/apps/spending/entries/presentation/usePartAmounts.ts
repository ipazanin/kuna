import { computed, ref } from 'vue'

import { positiveAmount } from './useTransferTyping'
import { words } from './words'
import { atPartAmounts } from '../domain/amountChange'
import type { AmountChange } from '../domain/amountChange'
import type { Transaction } from '../../workbook/domain/transaction'
import type { TransactionItem } from '../../workbook/domain/transactionItem'
import { absAccountMoney } from '../../../../shared/money/accountMoney'
import { amountForTyping } from '../../../../shared/money/typedAmount'

/** The amount typed for each part of a split entry on the entry's edit page, by the part's id, while the entry's amount changes through its parts. */
export function usePartAmounts(entry: () => Transaction | null, lines: () => readonly TransactionItem[], change: () => AmountChange) {
  const typed = ref<Record<string, string>>({})
  const editable = computed(() => change() === 'parts')

  function start(): void {
    typed.value = editable.value ? Object.fromEntries(lines().map((line) => [line.id, amountForTyping(absAccountMoney(line.amount))])) : {}
  }

  /** The entry with its parts at the amounts typed and its amount what they add up to, or null while an amount does not read. */
  const retyped = computed(() => {
    const row = entry()
    if (row === null || !editable.value) return null
    const amounts = lines().map((line) => [line.id, positiveAmount(typed.value[line.id] ?? '')] as const)
    if (amounts.some(([, amount]) => amount === null)) return null
    return atPartAmounts({ row, items: lines() }, new Map(amounts.flatMap(([id, amount]) => (amount === null ? [] : [[id, amount]]))))
  })

  function errorOf(line: TransactionItem): string | null {
    return editable.value && positiveAmount(typed.value[line.id] ?? '') === null ? words.dialog.anAmount : null
  }

  function typeAmount(line: Pick<TransactionItem, 'id'>, text: string): void {
    typed.value = { ...typed.value, [line.id]: text }
  }

  return { typed, editable, start, retyped, errorOf, typeAmount }
}

export type PartAmounts = ReturnType<typeof usePartAmounts>

/** The id of the line under a part that says why its typed amount does not read, which the amount field points to. */
export function partAmountErrorId(line: Pick<TransactionItem, 'id'>): string {
  return `spending-entry-part-amount-error-${line.id}`
}
