import { words } from '../../app/words'
import { accountMoneyFromCents } from '../../money/accountMoney'
import { currencyCodeOf } from '../../money/currencyCode'
import type { CurrencyCode } from '../../money/currencyCode'
import { DECIMAL_ONE, decimalOfNumber } from '../../money/decimal'
import type { Decimal } from '../../money/decimal'
import { moneyFromAmount, moneyFromCents, plainAmount } from '../../money/money'
import { workedSum } from '../../money/workedSum'
import type { WorkedTerm } from '../../money/workedSum'
import type { FigureAmount, WorkedOperand } from '../domain/chatRefs'
import { refusal } from './chatReads'
import type { ChatReads, ChatToolAnswer } from './chatReads'

/** One amount of a sum as the model writes it: a figure ref or decimal text, added or taken away, and multiplied or divided by a plain number. */
export interface WorkOutTerm {
  readonly sign: '+' | '-'
  readonly amount: string
  readonly currency: string | null
  readonly times: number | null
  readonly over: number | null
}

export interface WorkOutInput {
  readonly terms: readonly WorkOutTerm[]
}

const FIGURE_REF = /^\[?(f\d+)\]?$/
const WRITTEN_AMOUNT = /^\d+(?:\.\d{1,2})?$/

/** An amount of the sum as Kuna read it, or why it cannot go into one. */
type Operand = { readonly cents: number; readonly currency: CurrencyCode; readonly ofAccount: boolean } | { readonly refused: string }

function operandOf(term: WorkOutTerm, { refs }: ChatReads): Operand {
  const written = term.amount.trim()
  const ref = FIGURE_REF.exec(written)?.[1]
  if (ref !== undefined) {
    const figure = refs.figureOf(ref)
    return figure === null ? { refused: words.sumRefusals.notARef } : { cents: figure.cents, currency: figure.currency, ofAccount: figure.of === 'account' }
  }
  if (!WRITTEN_AMOUNT.test(written)) return { refused: words.sumRefusals.notAnAmount }
  const cents = moneyFromAmount(Number(written))
  if (!refs.amountRead(cents)) return { refused: words.sumRefusals.notRead }
  const currency = term.currency === null ? null : currencyCodeOf(term.currency.trim())
  return currency === null ? { refused: words.sumRefusals.noCurrency } : { cents, currency, ofAccount: false }
}

/** A plain number above zero as an exact decimal, one for none, or null for anything else. */
function factorOf(number: number | null): Decimal | null {
  if (number === null) return DECIMAL_ONE
  const factor = decimalOfNumber(number, 12)
  return factor === null || factor <= 0n ? null : factor
}

/**
 * Works out a sum of amounts read in this chat or typed by the person, each multiplied or divided by a plain number, and
 * hands back its figure ref, so an answer quotes Kuna's own figure. The sum rounds once to the cent, in one currency.
 */
export function workOut({ terms }: WorkOutInput, reads: ChatReads): ChatToolAnswer {
  if (terms.length === 0) return refusal(words.sumRefusals.noAmounts)
  const worked: WorkedTerm<number>[] = []
  const currencies = new Set<CurrencyCode>()
  let ofAccount = false
  for (const term of terms) {
    const operand = operandOf(term, reads)
    if ('refused' in operand) return refusal(operand.refused)
    const times = factorOf(term.times)
    const over = factorOf(term.over)
    if (times === null || over === null) return refusal(words.sumRefusals.notAPlainNumber)
    currencies.add(operand.currency)
    ofAccount ||= operand.ofAccount
    worked.push({ minus: term.sign === '-', cents: operand.cents, times, over })
  }
  const [currency] = currencies
  if (currencies.size > 1 || currency === undefined) return refusal(words.sumRefusals.twoCurrencies)
  const cents = workedSum(worked)
  if (cents === null) return refusal(words.sumRefusals.notAPlainNumber)
  const amountOf = (cents: number): FigureAmount => (ofAccount ? { of: 'account', cents: accountMoneyFromCents(cents), currency } : { of: 'app', cents: moneyFromCents(cents), currency })
  const working = terms.map((term, at): WorkedOperand => ({ minus: term.sign === '-', amount: amountOf(worked[at]!.cents), times: term.times, over: term.over }))
  const ref = reads.refs.figureRef(`work_out/${JSON.stringify(terms)}`, amountOf(cents), working)
  return { text: JSON.stringify({ computedBy: 'Kuna', ref, amount: `${plainAmount(cents)} ${currency}` }), isError: false }
}
