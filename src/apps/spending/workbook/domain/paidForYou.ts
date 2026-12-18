import { holdsLink, linksOfItems } from './rowItems'
import { paidForYou } from './transaction'
import type { Transaction } from './transaction'
import type { TransactionItem } from './transactionItem'

/** Why an entry with no account breaks the rule of money someone else paid for you. */
export type PaidForYouProblem = 'money-in' | 'not-typed' | 'transfer-leg' | 'import-key' | 'receipt' | 'not-linked' | 'links-apart'

/**
 * Why an entry someone else paid for you does not hold, or null. It is money out you typed, never a transfer's leg, a bank's
 * row or an entry with a receipt, and every part links to the one movement on the loan with the person who paid. Spending reads
 * a link without knowing Loans' kinds, so the link's kind is checked where the link is made. An entry on an account always holds.
 */
export function paidForYouProblem(
  row: Pick<Transaction, 'account' | 'amount' | 'source' | 'pair' | 'importKey'>,
  items: readonly Pick<TransactionItem, 'link'>[],
  receipt: boolean,
): PaidForYouProblem | null {
  if (!paidForYou(row)) return null
  const problem = rowProblem(row, receipt)
  if (problem !== null) return problem
  if (items.some((item) => item.link === null)) return 'not-linked'
  return linksOfItems(items).length > 1 ? 'links-apart' : null
}

/** Why the row itself, whatever its parts link to, cannot be money someone else paid for you. */
function rowProblem(row: Pick<Transaction, 'amount' | 'source' | 'pair' | 'importKey'>, receipt: boolean): Exclude<PaidForYouProblem, 'not-linked' | 'links-apart'> | null {
  if (row.amount > 0) return 'money-in'
  if (row.source !== 'typed') return 'not-typed'
  if (row.pair !== null) return 'transfer-leg'
  if (row.importKey !== '') return 'import-key'
  return receipt ? 'receipt' : null
}

/**
 * Whether an entry on an account may become one someone else paid for you: as such an entry it holds by `paidForYouProblem` once
 * linked, and none of its parts links to anything yet.
 */
export function mayBecomePaidForYou(row: Pick<Transaction, 'amount' | 'source' | 'pair' | 'importKey'>, items: readonly Pick<TransactionItem, 'link'>[], receipt: boolean): boolean {
  return rowProblem(row, receipt) === null && !holdsLink(items)
}
