import { dayLabel } from '../../../../../shared/calendar/dayLabel'
import { negateMoney } from '../../../../../shared/money/money'
import { formatMoney } from '../../../../../shared/money/moneyFormat'
import type { OwnerLoan } from '../domain/ownerLoans'
import { words } from './words'

/** What a loan that is part of a split payment came out of, such as "Part of €60.00 to Paper & Ink on 2 Oct 2025: printer ink", or null for a whole row. */
export function loanPartOf(loan: Pick<OwnerLoan, 'row'>): string | null {
  const split = loan.row.split
  if (split === undefined) return null
  const paid = words.owed.partOf(formatMoney(negateMoney(split.whole.amount)), split.whole.counterparty, dayLabel(split.whole.date))
  return split.note === '' ? paid : `${paid}: ${split.note}`
}
