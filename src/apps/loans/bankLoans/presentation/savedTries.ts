import type { ChangeLine } from '../../../../shared/ui/ChangeListCard.vue'
import { wordsFor as bankLoanWordsFor } from '../application/words'
import type { BankLoan } from '../../workbook/domain/bankLoan'
import { NO_COSTS } from '../../scenarios/domain/loanScenario'
import { scenarioOutcome } from '../../scenarios/domain/scenarioOutcome'
import { interestAboveBase, payoffMonthsLater } from '../../scenarios/domain/scenarioComparison'
import { asItStands } from '../../scenarios/domain/scenarioPlan'
import { scenarioKey, workedScenario } from '../../scenarios/domain/workedScenario'
import { refusalText, spanOf, spanText } from '../../scenarios/presentation/scenarioComparison'
import { interestAgainst, triedSummary } from '../../scenarios/presentation/scenariosView'
import type { BankLoanBook, ScenarioBook } from '../../workbook/domain/readLoanBook'
import type { CivilDate } from '../../../../shared/calendar/civilDate'
import { dayLabel } from '../../../../shared/calendar/dayLabel'
import { formatMoney, formatRate } from '../../../../shared/money/moneyFormat'
import type { TriedChange } from '../domain/whatIf'
import { fractionOf } from '../domain/yearlyRate'

/** A saved try as its list shows it, with the scenario it deletes. */
export interface SavedTry extends ChangeLine {
  readonly kept: ScenarioBook
}

/** What a try is called when What if saves it, and wherever a saved term change shows. */
export function tryName(change: TriedChange, repayment: BankLoan['repayment']): string {
  const loanWords = bankLoanWordsFor(repayment)
  switch (change.kind) {
    case 'extra-payment':
      return loanWords.tryNames.extra(formatMoney(change.amount), dayLabel(change.date), loanWords.effects[change.effect].label.toLowerCase())
    case 'rate-change':
      return loanWords.tryNames.rate(formatRate(fractionOf(change.rate)), dayLabel(change.from))
    case 'term-change':
      return loanWords.tryNames.term(spanOf(change.instalments), dayLabel(change.from))
  }
}

/**
 * Each try saved for the loan, worked out from today against the loan as it stands: what it changes,
 * then the interest it saves and how much sooner the loan is paid off, or why Kuna cannot work it out.
 * A try of one term change takes its name from the change, whatever name the file keeps.
 */
export function savedTries(book: BankLoanBook, scenarios: readonly ScenarioBook[], today: CivilDate): SavedTry[] {
  const effects = bankLoanWordsFor(book.loan.repayment).effects
  const plan = asItStands(book)
  const stands = plan === null ? null : scenarioOutcome(plan, today)
  return scenarios
    .filter(({ scenario }) => scenario.start.kind === 'loan' && scenario.start.loan === book.loan.id)
    .map((kept) => {
      const worked = workedScenario(scenarioKey(kept.scenario), kept.scenario.name, kept, { ...book, costs: NO_COSTS }, kept.changes, today)
      const summary = triedSummary(worked, effects)
      const outcome = worked.outcome
      const months = stands === null || outcome === null ? null : payoffMonthsLater(stands.payoff, outcome.payoff)
      const effect =
        'refused' in worked.plan
          ? refusalText(worked.plan)
          : stands === null || outcome === null
            ? null
            : [interestAgainst(interestAboveBase(outcome, stands)), ...(months === null || months === 0 ? [] : [spanText(months)])].join(', ')
      const [only] = kept.changes
      const title = kept.changes.length === 1 && only?.kind === 'term-change' ? tryName(only, book.loan.repayment) : kept.scenario.name
      return { key: worked.key, title, detail: effect === null ? summary : `${summary} ${effect}`, kept }
    })
}
