import { ZERO, addMoney } from '../../../../../shared/money/money'
import type { Money } from '../../../../../shared/money/money'
import type { OwnerAdvance, Transaction } from '../../../workbook/domain/workbook'
import type { HrDooWorkbook } from './hrDooPart'
import { ownerAdvances } from './ownerAdvances'
import { ownerLoans } from './ownerLoans'
import type { OwnerLoan } from './ownerLoans'

/** A loan to the owner or a cost the owner paid that a bank row lends, repays or pays back, with how much of the row goes to it. */
export type OwnerRowRecord =
  | { readonly kind: 'lent'; readonly loan: OwnerLoan; readonly amount: Money }
  | { readonly kind: 'repaid'; readonly loan: OwnerLoan; readonly amount: Money }
  | { readonly kind: 'reimbursed'; readonly advance: OwnerAdvance; readonly amount: Money }

/** What the parts of the row add up to, by the record they go to, in the order the records come. */
function summedBy<K>(shares: readonly { readonly of: K; readonly amount: Money }[]): { readonly of: K; readonly amount: Money }[] {
  const summed = new Map<K, Money>()
  for (const share of shares) summed.set(share.of, addMoney(summed.get(share.of) ?? ZERO, share.amount))
  return [...summed].map(([of, amount]) => ({ of, amount }))
}

/**
 * The loans to the owner a bank row as booked lends or repays and the costs of the owner it pays back, read over the books as
 * presented, where a split row is its parts, each part keeping its row's id.
 */
export function ownerRecordsOfRow(books: Pick<HrDooWorkbook, 'transactions' | 'categories' | 'ownerAdvances' | 'repaidBy'>, row: Pick<Transaction, 'id'>): readonly OwnerRowRecord[] {
  const { loans } = ownerLoans(books.transactions, books.categories)
  const { advances } = ownerAdvances(books.ownerAdvances, books.transactions, books.categories, books.repaidBy)
  const lent = loans.filter((loan) => loan.row.id === row.id).map((loan): OwnerRowRecord => ({ kind: 'lent', loan, amount: loan.amount }))
  const repaid = summedBy(loans.flatMap((loan) => loan.repayments.filter((share) => share.payment.id === row.id).map((share) => ({ of: loan, amount: share.applied })))).map(
    ({ of, amount }): OwnerRowRecord => ({ kind: 'repaid', loan: of, amount }),
  )
  const reimbursed = summedBy(advances.flatMap((line) => line.repayments.filter((share) => share.payment.id === row.id).map((share) => ({ of: line.advance, amount: share.applied })))).map(
    ({ of, amount }): OwnerRowRecord => ({ kind: 'reimbursed', advance: of, amount }),
  )
  return [...lent, ...repaid, ...reimbursed]
}
