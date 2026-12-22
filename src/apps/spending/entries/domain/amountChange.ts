import { fixedByBank } from './bankRows'
import type { Account } from '../../workbook/domain/account'
import { isSplit } from '../../workbook/domain/rowItems'
import type { ItemizedRow } from '../../workbook/domain/rowItems'
import type { Transaction } from '../../workbook/domain/transaction'
import type { TransactionItem } from '../../workbook/domain/transactionItem'
import { negateAccountMoney } from '../../../../shared/money/accountMoney'
import type { AccountMoney } from '../../../../shared/money/accountMoney'
import { partsOfTheirSum } from '../../../../shared/money/partsOfWhole'
import type { RecordId } from '../../../../shared/storage/domain/recordId'

/**
 * How a person may change an entry's amount: over the whole of an entry not split, part by part on one they split by hand with
 * the total following the parts, or not at all.
 */
export type AmountChange = 'whole' | 'parts' | 'fixed'

/**
 * How the entry's amount may change. The bank's row on a day the bank or its file fills keeps the amount the bank booked. A
 * receipt's lines keep the amounts printed on it, and the interest and principal a loan link split off keep the plan's. Any
 * other entry is the person's, a split one changed through its parts. Money someone else paid for you has no account, so no bank fixes it.
 */
export function amountChangeOf(
  row: Pick<Transaction, 'importKey' | 'date'>,
  account: Pick<Account, 'sources'> | null,
  items: readonly Pick<TransactionItem, 'receipt' | 'splitByLink'>[],
): AmountChange {
  if ((account !== null && fixedByBank(row, account)) || items.some((item) => item.receipt !== null || item.splitByLink)) return 'fixed'
  return isSplit(items) ? 'parts' : 'whole'
}

/**
 * The entry with each part at the amount typed for it, above zero and signed here as the entry is, and its amount what the
 * parts add up to. A part with no amount typed keeps its own. Null when a part would come to zero.
 */
export function atPartAmounts({ row, items }: ItemizedRow, typed: ReadonlyMap<RecordId, AccountMoney>): ItemizedRow | null {
  const signed = (amount: AccountMoney): AccountMoney => (row.amount < 0 ? negateAccountMoney(amount) : amount)
  const parts = items.map((item) => {
    const amount = typed.get(item.id)
    return amount === undefined ? item : { ...item, amount: signed(amount) }
  })
  const placed = partsOfTheirSum(parts.map((part) => part.amount))
  return 'refused' in placed ? null : { row: { ...row, amount: placed.whole }, items: parts }
}
