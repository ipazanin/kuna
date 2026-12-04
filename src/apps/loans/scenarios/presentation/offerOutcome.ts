import type { ScenarioOutcome } from '../domain/scenarioOutcome'
import { words } from './words'
import { fractionOf } from '../../bankLoans/domain/yearlyRate'
import type { YearlyRate } from '../../bankLoans/domain/yearlyRate'
import type { words as bankWords } from '../../bankLoans/presentation/words'
import { monthLabel } from '../../../../shared/calendar/monthLabel'
import { monthOf } from '../../../../shared/calendar/monthKey'
import { formatMoney, formatRate } from '../../../../shared/money/moneyFormat'
import type { Fact } from '../../../../shared/ui/FactGrid.vue'

export function rateShown(rate: YearlyRate): string {
  return formatRate(fractionOf(rate))
}

/** What an offer comes to as the edit page and the offer's page show it: the monthly instalment, with the last where it changes, then the payoff, interest, the total and Kuna's EKS. */
export function outcomeFacts(outcome: ScenarioOutcome, eks: YearlyRate | null, loanWords: typeof bankWords): { readonly instalment: Fact; readonly rest: readonly Fact[] } {
  const last = outcome.instalmentChanges && outcome.lastInstalment !== null ? { caption: loanWords.instalment.last(formatMoney(outcome.lastInstalment)) } : {}
  return {
    instalment: { label: loanWords.instalment.monthly, value: outcome.nextInstalment === null ? '–' : formatMoney(outcome.nextInstalment), ...last },
    rest: [
      { label: words.lines.payoff, value: outcome.payoff === null ? '–' : monthLabel(monthOf(outcome.payoff)) },
      { label: words.lines.interest, value: formatMoney(outcome.interest) },
      { label: words.lines.total, value: formatMoney(outcome.total) },
      { label: words.lines.eks, value: eks === null ? '–' : rateShown(eks) },
    ],
  }
}

/** "€1,012.45 a month, paid off Jan 2036", or the first and the last where the instalment changes, or null without a payoff. */
export function outcomeHeadline(outcome: ScenarioOutcome): string | null {
  if (outcome.payoff === null || outcome.nextInstalment === null) return null
  const month = monthLabel(monthOf(outcome.payoff))
  const first = formatMoney(outcome.nextInstalment)
  const last = outcome.lastInstalment
  if (!outcome.instalmentChanges || last === null) return words.editor.headline(first, month)
  return last < outcome.nextInstalment ? words.editor.headlineFalling(first, formatMoney(last), month) : words.editor.headlineRising(first, formatMoney(last), month)
}
