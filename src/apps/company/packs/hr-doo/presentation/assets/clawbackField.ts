import { amountShown } from '../../../../../../shared/money/amountTyping'
import { moneyFromAmount, plainAmount } from '../../../../../../shared/money/money'
import { typedAmount } from '../../../../../../shared/money/typedAmount'
import { amountText } from '../../../../../../shared/storage/domain/recordFields'
import { words as packWords } from '../words'

/** The keyword the grants tab stores for a clawback of the whole grant. */
const STORED_WHOLE = 'whole'

/** A clawback as the grant page shows it: the language's word for the whole grant, an amount grouped as a money field shows it, or the text as stored. */
export function clawbackShown(stored: string): string {
  const trimmed = stored.trim()
  if (trimmed.toLowerCase() === STORED_WHOLE) return packWords.grantColumns.clawbackWhole
  const number = Number(trimmed)
  return trimmed !== '' && Number.isFinite(number) && number >= 0 ? amountShown(plainAmount(moneyFromAmount(number))) : trimmed
}

/** A clawback as the grants tab stores it, from what was typed on the grant page. Text that is neither the word nor an amount is kept so the tab's reading can refuse it. */
export function clawbackStored(typed: string): string {
  const trimmed = typed.trim()
  if (trimmed.toLowerCase() === packWords.grantColumns.clawbackWhole.toLowerCase()) return STORED_WHOLE
  const amount = typedAmount(trimmed)
  return amount === null ? trimmed : amountText(amount)
}
