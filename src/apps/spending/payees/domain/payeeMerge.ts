import { keyOfPayee, newPayee, tidiedPayee } from './payeeDetails'
import { payeeNamed, rowPayeeKey } from './payeeDirectory'
import type { Payee } from '../../workbook/domain/payee'
import type { SpendingBook } from '../../workbook/domain/readSpendingBook'
import { normaliseIban } from '../../../../shared/text/fold'
import { isIban } from '../../../../shared/text/iban'

/**
 * The payee of the key as a merge takes them: the record you keep, or a new one of the name their entries spell, with the IBANs
 * their entries carry that no other payee holds added. A row of a new name from one of those IBANs then counts under the merged
 * payee too. Null when no payee has the key.
 */
export function payeeToMerge(book: Pick<SpendingBook, 'transactions' | 'items' | 'sharedCosts' | 'payees'>, key: string): Payee | null {
  const named = payeeNamed(book, key)
  if (named === null) return null
  const payee = book.payees.find((held) => keyOfPayee(held) === named.key) ?? newPayee(named.name)
  const heldElsewhere = new Set(book.payees.filter((held) => held.id !== payee.id).flatMap((held) => held.ibans))
  const ibans = book.transactions
    .filter((row) => rowPayeeKey(book, row) === named.key)
    .map((row) => normaliseIban(row.counterpartyIban))
    .filter((iban) => isIban(iban) && !heldElsewhere.has(iban))
  return tidiedPayee({ ...payee, ibans: [...payee.ibans, ...ibans] })
}
