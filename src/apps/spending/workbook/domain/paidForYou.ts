import { paidForYou } from './transaction'
import type { Transaction } from './transaction'
import type { TransactionItem } from './transactionItem'

/** Why an entry with no account breaks the rule of money someone else paid for you. */
export type PaidForYouProblem = 'money-in' | 'not-typed' | 'transfer-leg' | 'import-key' | 'not-linked'

/**
 * Why an entry someone else paid for you does not hold, or null. It is money out you typed, never a transfer's leg or a bank's
 * row, and every item links to the movement on the loan with the person who paid. Spending reads a link without knowing Loans'
 * kinds, so the link's kind is checked where the link is made. An entry on an account always holds.
 */
export function paidForYouProblem(row: Pick<Transaction, 'account' | 'amount' | 'source' | 'pair' | 'importKey'>, items: readonly Pick<TransactionItem, 'link'>[]): PaidForYouProblem | null {
  if (!paidForYou(row)) return null
  if (row.amount > 0) return 'money-in'
  if (row.source !== 'typed') return 'not-typed'
  if (row.pair !== null) return 'transfer-leg'
  if (row.importKey !== '') return 'import-key'
  return items.some((item) => item.link === null) ? 'not-linked' : null
}
