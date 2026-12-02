import type { PeriodsChangeRefusal } from '../../../../shared/app/accountSource'
import type { CivilDate } from '../../../../shared/calendar/civilDate'
import type { CurrencyCode } from '../../../../shared/money/currencyCode'
import type { DependentRefusal } from '../../../../shared/storage/domain/writeRules'
import type { InvestmentBookProblem } from './investmentBookProblem'

/**
 * Why an Investments write is refused. An instrument and an account are named as the file names them, and a mix by the name
 * the targets store.
 */
export type InvestmentWriteRefusal =
  | { readonly kind: 'sale-beyond'; readonly instrument: string; readonly date: CivilDate }
  | { readonly kind: 'transfer-beyond'; readonly instrument: string; readonly date: CivilDate }
  | { readonly kind: 'split-empties'; readonly instrument: string; readonly date: CivilDate }
  | { readonly kind: 'quote-currency-kept'; readonly instrument: string; readonly currency: CurrencyCode }
  | { readonly kind: 'targets-of-two-mixes'; readonly added: string; readonly kept: string }
  | { readonly kind: 'mail-owns-account'; readonly account: string }
  | { readonly kind: 'import-key-held' }
  | { readonly kind: 'account-sources'; readonly account: string; readonly refusal: PeriodsChangeRefusal; readonly undoing: boolean }
  | DependentRefusal<InvestmentBookProblem>
