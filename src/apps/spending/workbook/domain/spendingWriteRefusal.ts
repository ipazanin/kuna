import type { DependentRefusal } from '../../../../shared/storage/domain/writeRules'
import type { SpendingBookProblem } from './spendingBookProblem'

/** Why a Spending write is refused. An account and a category are named by their labels. */
export type SpendingWriteRefusal =
  | { readonly kind: 'statement-row-account' }
  | { readonly kind: 'by-hand-on-bank-account'; readonly account: string }
  | { readonly kind: 'fixed-category-kept'; readonly category: string }
  | { readonly kind: 'currency-kept'; readonly account: string; readonly currency: string }
  | { readonly kind: 'bank-link-without-iban'; readonly account: string }
  | { readonly kind: 'rows-of-another-source'; readonly account: string; readonly count: number }
  | { readonly kind: 'undo-after-handover'; readonly account: string }
  | DependentRefusal<SpendingBookProblem>
