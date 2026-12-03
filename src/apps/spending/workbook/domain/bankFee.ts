import { categoryWithRole } from './category'
import type { Category } from './category'
import type { RecordId } from '../../../../shared/storage/domain/recordId'
import { absAccountMoney, negateAccountMoney } from '../../../../shared/money/accountMoney'
import type { AccountMoney } from '../../../../shared/money/accountMoney'

/** What a fee row holds whether a statement file brings it or a typed transfer writes it. */
export interface BankFee {
  readonly amount: AccountMoney
  readonly payee: string
  readonly category: RecordId | null
}

/**
 * A fee the bank took, as a row of its own: money out, paid to the bank by its name, under the category with the bank fees
 * role. The payee is blank for an account with no bank, and the category is null in a book with no Bank fees, so the row waits on To review.
 */
export function bankFeeOf(fee: AccountMoney, bank: string | null, categories: readonly Category[]): BankFee {
  return { amount: negateAccountMoney(absAccountMoney(fee)), payee: bank ?? '', category: categoryWithRole(categories, 'bank-fees')?.id ?? null }
}
