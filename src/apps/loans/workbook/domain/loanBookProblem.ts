import type { CivilDate } from '../../../../shared/calendar/civilDate'
import type { BookFault } from '../../../../shared/storage/domain/storedFields'

/** Why the Loans file's reading leaves a record out or doubts it. A loan or a scenario is named by its name as the file stores it, and a field by its name in the file. */
export type LoanBookProblem =
  | { readonly kind: 'not-a-count'; readonly field: string; readonly text: string }
  | { readonly kind: 'interim-incomplete' }
  | { readonly kind: 'interim-outside'; readonly date: CivilDate; readonly drawdown: CivilDate; readonly firstInstalment: CivilDate }
  | { readonly kind: 'payer-without-subsidy' }
  | { readonly kind: 'subsidy-incomplete' }
  | { readonly kind: 'subsidy-past-end'; readonly last: number }
  | { readonly kind: 'first-not-after-drawdown'; readonly firstInstalment: CivilDate; readonly drawdown: CivilDate }
  | { readonly kind: 'too-many-instalments'; readonly most: number }
  | { readonly kind: 'not-a-rate'; readonly field: string; readonly text: string }
  | { readonly kind: 'paid-not-after-due'; readonly paid: CivilDate; readonly due: CivilDate }
  | { readonly kind: 'opening-below-zero' }
  | { readonly kind: 'expected-incomplete' }
  | { readonly kind: 'not-a-day-of-month'; readonly field: string; readonly text: string }
  | { readonly kind: 'expected-before-start'; readonly from: CivilDate; readonly start: CivilDate }
  | { readonly kind: 'cost-below-zero'; readonly field: string }
  | { readonly kind: 'offer-fields-on-loan'; readonly fields: readonly string[] }
  | { readonly kind: 'no-bank-loan' }
  | { readonly kind: 'no-informal-loan' }
  | { readonly kind: 'no-scenario' }
  | { readonly kind: 'not-a-due-date'; readonly field: 'from' | 'due'; readonly date: CivilDate; readonly loan: string }
  | { readonly kind: 'rate-shares-day'; readonly loan: string; readonly from: CivilDate }
  | { readonly kind: 'leaves-without-rate'; readonly from: CivilDate; readonly loan: string; readonly firstInstalment: CivilDate }
  | { readonly kind: 'before-drawdown'; readonly date: CivilDate; readonly loan: string; readonly drawdown: CivilDate }
  | { readonly kind: 'share-before-drawdown'; readonly from: CivilDate; readonly loan: string; readonly drawdown: CivilDate }
  | { readonly kind: 'share-changes-same-day'; readonly loan: string; readonly from: CivilDate }
  | { readonly kind: 'no-plan'; readonly firstInstalment: CivilDate }
  | { readonly kind: 'late-shares-due'; readonly loan: string; readonly due: CivilDate }
  | { readonly kind: 'before-start'; readonly date: CivilDate; readonly loan: string; readonly start: CivilDate }
  | { readonly kind: 'second-move'; readonly scenario: string }
  | BookFault
