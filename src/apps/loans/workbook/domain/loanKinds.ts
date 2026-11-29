import type { BankLoan } from './bankLoan'
import type { ExtraPayment } from './extraPayment'
import type { InformalLoan } from './informalLoan'
import type { LateInstalment } from './lateInstalment'
import type { LoanBookProblem } from './loanBookProblem'
import type { LoanShare } from './loanShare'
import type { Movement } from './movement'
import type { RatePeriod } from './ratePeriod'
import type { LoanScenario, ScenarioChange } from '../../scenarios/domain/loanScenario'
import { recordKind } from '../../../../shared/storage/domain/recordKind'

export const BANK_LOAN_RECORDS = recordKind<BankLoan, LoanBookProblem>('bank-loan', {
  en: { one: 'bank loan', many: 'bank loans', article: 'a' },
  hr: { one: 'kredit', of: 'kredita', few: 'kredita', other: 'kredita', gender: 'masculine' },
})
export const RATE_PERIOD_RECORDS = recordKind<RatePeriod, LoanBookProblem>('rate-period', {
  en: { one: 'rate period', many: 'rate periods', article: 'a' },
  hr: { one: 'razdoblje kamatne stope', of: 'razdoblja kamatne stope', few: 'razdoblja kamatne stope', other: 'razdoblja kamatne stope', gender: 'neuter' },
})
export const EXTRA_PAYMENT_RECORDS = recordKind<ExtraPayment, LoanBookProblem>('extra-payment', {
  en: { one: 'extra payment', many: 'extra payments', article: 'an' },
  hr: { one: 'prijevremena otplata', of: 'prijevremene otplate', few: 'prijevremene otplate', other: 'prijevremenih otplata', gender: 'feminine' },
})
export const LATE_INSTALMENT_RECORDS = recordKind<LateInstalment, LoanBookProblem>('late-instalment', {
  en: { one: 'late instalment', many: 'late instalments', article: 'a' },
  hr: { one: 'zakašnjela rata', of: 'zakašnjele rate', few: 'zakašnjele rate', other: 'zakašnjelih rata', gender: 'feminine' },
})
export const INFORMAL_LOAN_RECORDS = recordKind<InformalLoan, LoanBookProblem>('informal-loan', {
  en: { one: 'informal loan', many: 'informal loans', article: 'an' },
  hr: { one: 'pozajmica', of: 'pozajmice', few: 'pozajmice', other: 'pozajmica', gender: 'feminine' },
})
export const MOVEMENT_RECORDS = recordKind<Movement, LoanBookProblem>('movement', {
  en: { one: 'movement', many: 'movements', article: 'a' },
  hr: { one: 'promjena', of: 'promjene', few: 'promjene', other: 'promjena', gender: 'feminine' },
})
export const LOAN_SCENARIO_RECORDS = recordKind<LoanScenario, LoanBookProblem>('loan-scenario', {
  en: { one: 'scenario', many: 'scenarios', article: 'a' },
  hr: { one: 'scenarij', of: 'scenarija', few: 'scenarija', other: 'scenarija', gender: 'masculine' },
})
export const SCENARIO_CHANGE_RECORDS = recordKind<ScenarioChange, LoanBookProblem>('scenario-change', {
  en: { one: 'scenario change', many: 'scenario changes', article: 'a' },
  hr: { one: 'promjena scenarija', of: 'promjene scenarija', few: 'promjene scenarija', other: 'promjena scenarija', gender: 'feminine' },
})
export const LOAN_SHARE_RECORDS = recordKind<LoanShare, LoanBookProblem>('loan-share', {
  en: { one: 'share change', many: 'share changes', article: 'a' },
  hr: { one: 'promjena udjela', of: 'promjene udjela', few: 'promjene udjela', other: 'promjena udjela', gender: 'feminine' },
})
