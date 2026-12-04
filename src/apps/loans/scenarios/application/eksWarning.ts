import { words } from './words'
import { eksAgreement } from '../domain/eksAgreement'
import { fractionOf } from '../../bankLoans/domain/yearlyRate'
import type { YearlyRate } from '../../bankLoans/domain/yearlyRate'
import { formatRate } from '../../../../shared/money/moneyFormat'

/** The warning an offer's pages and the chat's offer card give when Kuna's EKS strays from the one the bank printed, or null when it does not. */
export function eksWarning(estimated: YearlyRate | null, printed: YearlyRate | null): string | null {
  const agreement = eksAgreement(estimated, printed)
  return agreement.kind === 'differs' ? words.eksDiffers(formatRate(fractionOf(agreement.estimated)), formatRate(fractionOf(agreement.printed))) : null
}
