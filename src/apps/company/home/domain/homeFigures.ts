import type { Money } from '../../../../shared/money/money'
import { latestBalances } from '../../cash/domain/balances'
import type { CashBook } from '../../cash/domain/balances'
import { reviewCount } from '../../workbook/domain/needsReview'

/** What the company's card on the Kuna home shows. */
export interface CompanyHomeFigures {
  /** Every account at its latest balance, whatever the filters say. */
  readonly cashOnHand: Money
  /** The rows that wait for review, as the menu counts them. */
  readonly toReview: number
}

export function companyHomeFigures(book: CashBook): CompanyHomeFigures {
  return { cashOnHand: latestBalances(book).cashOnHand.amount, toReview: reviewCount(book.transactions) }
}
