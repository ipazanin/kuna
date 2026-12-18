import { holdsLink, linksOfItems } from './rowItems'
import { paidForYou } from './transaction'
import type { Transaction } from './transaction'
import type { TransactionItem } from './transactionItem'

/** Why an entry with no account breaks the rule of money someone else paid for you. */
export type PaidForYouProblem = 'money-in' | 'not-typed' | 'transfer-leg' | 'import-key' | 'receipt' | 'shared-cost' | 'not-linked' | 'links-apart'

/** What of an entry's parts the rule reads: what each links to and the shared cost it is in. */
type PaidPart = Pick<TransactionItem, 'link' | 'sharedCost'>

/**
 * Why an entry someone else paid for you does not hold, or null. It is money out you typed, never a transfer's leg, a bank's
 * row or an entry with a receipt, no part of it is in a shared cost, whose members need money from your own accounts, and every
 * part links to the one movement on the loan with the person who paid. Spending reads a link without knowing Loans' kinds, so
 * the link's kind is checked where the link is made. An entry on an account always holds.
 */
export function paidForYouProblem(row: Pick<Transaction, 'account' | 'amount' | 'source' | 'pair' | 'importKey'>, items: readonly PaidPart[], receipt: boolean): PaidForYouProblem | null {
  if (!paidForYou(row)) return null
  const problem = entryProblem(row, items, receipt)
  if (problem !== null) return problem
  if (items.some((item) => item.link === null)) return 'not-linked'
  return linksOfItems(items).length > 1 ? 'links-apart' : null
}

/** Why the entry, whatever its parts link to, cannot be money someone else paid for you. */
function entryProblem(
  row: Pick<Transaction, 'amount' | 'source' | 'pair' | 'importKey'>,
  items: readonly PaidPart[],
  receipt: boolean,
): Exclude<PaidForYouProblem, 'not-linked' | 'links-apart'> | null {
  if (row.amount > 0) return 'money-in'
  if (row.source !== 'typed') return 'not-typed'
  if (row.pair !== null) return 'transfer-leg'
  if (row.importKey !== '') return 'import-key'
  if (receipt) return 'receipt'
  return items.some((item) => item.sharedCost !== null) ? 'shared-cost' : null
}

/**
 * Whether an entry on an account may become one someone else paid for you: as such an entry it holds by `paidForYouProblem` once
 * linked, and none of its parts links to anything yet.
 */
export function mayBecomePaidForYou(row: Pick<Transaction, 'amount' | 'source' | 'pair' | 'importKey'>, items: readonly PaidPart[], receipt: boolean): boolean {
  return entryProblem(row, items, receipt) === null && !holdsLink(items)
}
