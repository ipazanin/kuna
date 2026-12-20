import { decimalOfNumber } from '../../money/decimal'
import { formatAccountMoney, formatMoney, formatQuantity } from '../../money/moneyFormat'
import { intlLocale } from '../../text/language'
import type { FigureAmount, WorkedOperand } from '../domain/chatRefs'

/** The most decimals a factor of a sum shows, which a plain number such as 1.5 or 3 never reaches. */
const FACTOR_DECIMALS = 6

function amountText(amount: FigureAmount): string {
  return amount.of === 'account' ? formatAccountMoney(amount.cents, amount.currency) : formatMoney(amount.cents, 'negative', { currency: amount.currency, locale: intlLocale })
}

function factorText(factor: number): string {
  return formatQuantity(decimalOfNumber(factor, 12)!, FACTOR_DECIMALS)
}

/**
 * One amount of the working with its factors. After a sign it goes in brackets when it is below zero, so two signs never meet,
 * and after another amount also when it has a factor, so a person reading left to right divides before taking it away.
 */
function operandText({ amount, times, over }: WorkedOperand, first: boolean, afterSign: boolean): string {
  const factors = [...(times === null ? [] : [`× ${factorText(times)}`]), ...(over === null ? [] : [`÷ ${factorText(over)}`])]
  const text = [amountText(amount), ...factors].join(' ')
  return afterSign && (amount.cents < 0 || (!first && factors.length > 0)) ? `(${text})` : text
}

/** How Kuna worked out a figure for the chat, as the card shows it under the figure, such as 300,00 € − (180,00 € ÷ 2). */
export function workingLine(working: readonly WorkedOperand[]): string {
  return working
    .map((operand, at) => {
      const first = at === 0
      const text = operandText(operand, first, !first || operand.minus)
      if (first) return operand.minus ? `−${text}` : text
      return `${operand.minus ? '−' : '+'} ${text}`
    })
    .join(' ')
}
